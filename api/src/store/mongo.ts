import mongoose, { Schema } from 'mongoose';
import { Bucket, MatchState } from '../cricket/engine';
import { BallRow, ChatRow, LeaderRow, MatchRow, PredictionRow, Store, UserRow } from './types';

/**
 * MongoDB store (Mongoose). Same contract as the in-memory store.
 * Unique indexes make concurrent duplicate writes fail with error 11000, so
 * the API returns 409 instead of storing two rows.
 */

interface UserDoc {
  _id?: mongoose.Types.ObjectId;
  email: string;
  name: string;
  passwordHash: string;
  role: 'fan' | 'admin';
}

interface MatchDoc {
  _id?: mongoose.Types.ObjectId;
  matchId: string;
  name: string;
  status: string;
  simState: MatchState | null;
  inningsSummaries: { innings: number; highlights: string[]; createdAt: Date }[];
}

interface BallDoc extends Omit<BallRow, 'timestamp'> {
  _id?: mongoose.Types.ObjectId;
  timestamp: Date;
}

interface PredictionDoc {
  _id?: mongoose.Types.ObjectId;
  userId: string;
  matchId: string;
  innings: number;
  over: number;
  bucket: Bucket;
  points: number;
  createdAt: Date;
}

interface ChatDoc {
  _id?: mongoose.Types.ObjectId;
  matchId: string;
  userId: string;
  name: string;
  text: string;
  createdAt: Date;
}

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true },
    name: { type: String, required: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['fan', 'admin'], default: 'fan' },
  },
  { versionKey: false, timestamps: true },
);

const matchSchema = new Schema(
  {
    matchId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    status: { type: String, default: 'live' },
    simState: { type: Schema.Types.Mixed, default: null },
    inningsSummaries: { type: [Schema.Types.Mixed], default: [] },
  },
  { versionKey: false, timestamps: true },
);

const ballSchema = new Schema(
  {
    matchId: { type: String, required: true },
    seq: { type: Number, required: true },
    innings: Number,
    over: Number,
    ballInOver: Number,
    isLegal: Boolean,
    runs: Number,
    extras: Number,
    extraType: { type: String, default: null },
    isWicket: Boolean,
    wicketType: { type: String, default: null },
    batsman: String,
    nonStriker: String,
    bowler: String,
    commentary: { type: String, default: null },
    scoreRuns: Number,
    scoreWickets: Number,
    scoreOvers: String,
    runRate: Number,
    timestamp: { type: Date, default: () => new Date() },
  },
  { versionKey: false },
);

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, innings: 1, over: 1 });

const predictionSchema = new Schema(
  {
    userId: { type: String, required: true },
    matchId: { type: String, required: true },
    innings: Number,
    over: Number,
    bucket: String,
    points: { type: Number, default: 0 },
    createdAt: { type: Date, default: () => new Date() },
  },
  { versionKey: false },
);

predictionSchema.index({ matchId: 1, innings: 1, over: 1, userId: 1 }, { unique: true });

const chatSchema = new Schema(
  {
    matchId: { type: String, required: true },
    userId: { type: String, required: true },
    name: String,
    text: String,
    createdAt: { type: Date, default: () => new Date() },
  },
  { versionKey: false },
);

chatSchema.index({ matchId: 1, createdAt: -1 });

function register(name: string, schema: Schema) {
  return (mongoose.models[name] as mongoose.Model<any>) ?? (mongoose.model(name, schema) as mongoose.Model<any>);
}

export class MongoStore implements Store {
  private User = register('KbUser', userSchema);
  private Match = register('KbMatch', matchSchema);
  private Ball = register('KbBall', ballSchema);
  private Prediction = register('KbPrediction', predictionSchema);
  private Chat = register('KbChat', chatSchema);

  async init(): Promise<void> {
    const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/krikbuzz';
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000, maxPoolSize: 10 });
    await Promise.all([
      this.User.init(),
      this.Match.init(),
      this.Ball.init(),
      this.Prediction.init(),
      this.Chat.init(),
    ]);
    console.log('[mongo] connected');
  }

  async close(): Promise<void> {
    await mongoose.connection.close();
  }

  private static user(row: UserDoc): UserRow {
    return {
      id: String(row._id),
      email: row.email,
      name: row.name,
      passwordHash: row.passwordHash,
      role: row.role,
    };
  }

  async createUser(input: { email: string; name: string; passwordHash: string; role?: 'fan' | 'admin' }): Promise<UserRow> {
    const doc = await this.User.create({
      email: input.email.toLowerCase(),
      name: input.name,
      passwordHash: input.passwordHash,
      role: input.role ?? 'fan',
    });
    return MongoStore.user(doc.toObject() as unknown as UserDoc);
  }

  async findUserByEmail(email: string): Promise<UserRow | null> {
    const doc = await this.User.findOne({ email: email.toLowerCase() }).lean<UserDoc>();
    return doc ? MongoStore.user(doc) : null;
  }

  async findUserById(id: string): Promise<UserRow | null> {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await this.User.findById(id).lean<UserDoc>();
    return doc ? MongoStore.user(doc) : null;
  }

  async upsertAdmin(input: { email: string; name: string; passwordHash: string }): Promise<void> {
    await this.User.updateOne(
      { email: input.email.toLowerCase() },
      { $set: { name: input.name, passwordHash: input.passwordHash, role: 'admin' } },
      { upsert: true },
    );
  }

  async ensureMatch(input: { id: string; name: string; simState: MatchState }): Promise<void> {
    await this.Match.updateOne(
      { matchId: input.id },
      { $setOnInsert: { matchId: input.id, name: input.name, status: 'live', simState: input.simState } },
      { upsert: true },
    );
  }

  async getMatch(id: string): Promise<MatchRow | null> {
    const doc = await this.Match.findOne({ matchId: id }).lean<MatchDoc>();
    if (!doc) return null;
    return { id: doc.matchId, name: doc.name, status: doc.status, simState: doc.simState ?? null };
  }

  async saveMatchState(id: string, state: MatchState): Promise<void> {
    await this.Match.updateOne({ matchId: id }, { $set: { simState: state } }, { upsert: true });
  }

  async insertBall(ball: BallRow): Promise<void> {
    try {
      await this.Ball.create({ ...ball, timestamp: new Date(ball.timestamp) });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) return;
      throw error;
    }
  }

  private static ball(row: BallDoc): BallRow {
    return {
      matchId: row.matchId,
      seq: row.seq,
      innings: row.innings,
      over: row.over,
      ballInOver: row.ballInOver,
      isLegal: row.isLegal,
      runs: row.runs,
      extras: row.extras,
      extraType: row.extraType as BallRow['extraType'],
      isWicket: row.isWicket,
      wicketType: row.wicketType,
      batsman: row.batsman,
      nonStriker: row.nonStriker,
      bowler: row.bowler,
      commentary: row.commentary,
      scoreRuns: row.scoreRuns,
      scoreWickets: row.scoreWickets,
      scoreOvers: row.scoreOvers,
      runRate: row.runRate,
      timestamp: new Date(row.timestamp).toISOString(),
    };
  }

  async ballsAfter(matchId: string, since: number): Promise<BallRow[]> {
    const docs = await this.Ball.find({ matchId, seq: { $gt: since } }).sort({ seq: 1 }).lean<BallDoc[]>();
    return docs.map(MongoStore.ball);
  }

  async lastBall(matchId: string): Promise<BallRow | null> {
    const doc = await this.Ball.findOne({ matchId }).sort({ seq: -1 }).lean<BallDoc>();
    return doc ? MongoStore.ball(doc) : null;
  }

  async ballsInOver(matchId: string, innings: number, over: number): Promise<BallRow[]> {
    const docs = await this.Ball.find({ matchId, innings, over }).sort({ seq: 1 }).lean<BallDoc[]>();
    return docs.map(MongoStore.ball);
  }

  async setCommentary(matchId: string, seq: number, commentary: string): Promise<void> {
    await this.Ball.updateOne({ matchId, seq }, { $set: { commentary } });
  }

  private static prediction(row: PredictionDoc): PredictionRow {
    return {
      id: String(row._id),
      userId: row.userId,
      matchId: row.matchId,
      innings: row.innings,
      over: row.over,
      bucket: row.bucket,
      points: row.points,
      createdAt: new Date(row.createdAt).toISOString(),
    };
  }

  async createPrediction(input: {
    userId: string;
    matchId: string;
    innings: number;
    over: number;
    bucket: Bucket;
  }): Promise<PredictionRow | null> {
    try {
      const doc = await this.Prediction.create({ ...input, points: 0, createdAt: new Date() });
      return MongoStore.prediction(doc.toObject() as unknown as PredictionDoc);
    } catch (error) {
      if ((error as { code?: number }).code === 11000) return null;
      throw error;
    }
  }

  async predictionsForOver(matchId: string, innings: number, over: number): Promise<PredictionRow[]> {
    const docs = await this.Prediction.find({ matchId, innings, over }).lean<PredictionDoc[]>();
    return docs.map(MongoStore.prediction);
  }

  async setPredictionPoints(id: string, points: number): Promise<void> {
    if (!mongoose.isValidObjectId(id)) return;
    await this.Prediction.updateOne({ _id: id }, { $set: { points } });
  }

  async predictionsForUser(matchId: string, userId: string): Promise<PredictionRow[]> {
    const docs = await this.Prediction.find({ matchId, userId }).sort({ createdAt: -1 }).lean<PredictionDoc[]>();
    return docs.map(MongoStore.prediction);
  }

  async leaderboard(matchId: string): Promise<LeaderRow[]> {
    const grouped = await this.Prediction.aggregate<{
      _id: string;
      points: number;
      exactHits: number;
      totalPredictions: number;
    }>([
      { $match: { matchId } },
      {
        $group: {
          _id: '$userId',
          points: { $sum: '$points' },
          exactHits: { $sum: { $cond: [{ $eq: ['$points', 10] }, 1, 0] } },
          totalPredictions: { $sum: 1 },
        },
      },
    ]);

    const rows: LeaderRow[] = [];
    for (const row of grouped) {
      const user = await this.findUserById(row._id);
      if (!user) continue;
      rows.push({
        userId: row._id,
        name: user.name,
        points: row.points,
        exactHits: row.exactHits,
        totalPredictions: row.totalPredictions,
        rank: 0,
      });
    }
    return rows
      .sort((a, b) => b.points - a.points || b.exactHits - a.exactHits || a.name.localeCompare(b.name))
      .map((row, index) => ({ ...row, rank: index + 1 }));
  }

  private static chat(row: ChatDoc): ChatRow {
    return {
      id: String(row._id),
      matchId: row.matchId,
      userId: row.userId,
      name: row.name,
      text: row.text,
      createdAt: new Date(row.createdAt).toISOString(),
    };
  }

  async addChat(input: Omit<ChatRow, 'id' | 'createdAt'>): Promise<ChatRow> {
    const doc = await this.Chat.create({ ...input, createdAt: new Date() });
    return MongoStore.chat(doc.toObject() as unknown as ChatDoc);
  }

  async chatHistory(matchId: string, limit = 100): Promise<ChatRow[]> {
    const docs = await this.Chat.find({ matchId }).sort({ createdAt: -1 }).limit(limit).lean<ChatDoc[]>();
    return docs.reverse().map(MongoStore.chat);
  }

  async saveSummary(matchId: string, innings: number, highlights: string[]): Promise<void> {
    await this.Match.updateOne(
      { matchId },
      { $push: { inningsSummaries: { innings, highlights, createdAt: new Date() } } },
    );
  }

  async summaries(matchId: string): Promise<{ innings: number; highlights: string[]; createdAt: string }[]> {
    const doc = await this.Match.findOne({ matchId }).lean<MatchDoc>();
    return (doc?.inningsSummaries ?? []).map((summary) => ({
      innings: summary.innings,
      highlights: summary.highlights,
      createdAt: new Date(summary.createdAt).toISOString(),
    }));
  }
}
