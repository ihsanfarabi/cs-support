import { useMediaQuery } from '@astryxdesign/core/hooks';
import { VStack } from '@astryxdesign/core/Layout';
import { Text } from '@astryxdesign/core/Text';
import { useEffect, useRef, useState } from 'react';
import type { Customer } from './api';
import { formatUsd } from './format';

const DURATION = 1000;

/** The customer's balance, which counts up when a refund arrives. */
export function Balance({ customer, isLarge }: { customer: Customer; isLarge: boolean }) {
  return (
    <VStack gap={0}>
      <Text color="secondary">{customer.name}’s balance</Text>
      {/* A new customer's balance appears at once. */}
      <Amount key={customer.id} value={customer.balance} isLarge={isLarge} />
    </VStack>
  );
}

function Amount({ value, isLarge }: { value: number; isLarge: boolean }) {
  const [shown, setShown] = useState(value);
  const current = useRef(value);
  const isStill = useMediaQuery('(prefers-reduced-motion: reduce)');

  useEffect(() => {
    const from = current.current;
    const started = performance.now();
    let frame = 0;
    const tick = () => {
      const progress = isStill ? 1 : Math.min(1, (performance.now() - started) / DURATION);
      current.current = Math.round(value - (value - from) * (1 - progress) ** 3);
      setShown(current.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    if (from !== value) tick();
    return () => cancelAnimationFrame(frame);
  }, [value, isStill]);

  return <Text type={isLarge ? 'display-1' : 'display-3'} hasTabularNumbers>{formatUsd(shown)}</Text>;
}
