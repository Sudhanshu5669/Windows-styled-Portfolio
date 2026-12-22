"use client";

import { useSyncExternalStore } from 'react';
import styled from 'styled-components';
import { Panel } from 'react95';

const StyledClock = styled(Panel)`
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 10px;
  height: 28px;
  margin: 2px;
  font-size: 0.9rem;
  font-weight: bold;
  min-width: 80px;
`;

const everySecond = (tick: () => void) => {
  const timer = setInterval(tick, 1000);
  return () => clearInterval(timer);
};

const timeNow = () =>
  new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase();

// The server doesn't know the visitor's time, so it leaves the clock empty.
const timeOnServer = () => '';

export default function Clock() {
  const time = useSyncExternalStore(everySecond, timeNow, timeOnServer);
  return <StyledClock variant='well'>{time}</StyledClock>;
}
