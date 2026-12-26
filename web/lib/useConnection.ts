'use client';

import { useEffect, useState } from 'react';
import type { ConnectionStatus } from './types';
import { getConnection, subscribeConnection } from './connection';

export function useConnection(): ConnectionStatus {
  const [status, setStatus] = useState<ConnectionStatus>(getConnection());
  useEffect(() => subscribeConnection(setStatus), []);
  return status;
}
