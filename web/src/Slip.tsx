import { Card } from '@astryxdesign/core/Card';
import { VStack } from '@astryxdesign/core/Layout';
import { List, ListItem } from '@astryxdesign/core/List';
import { Section } from '@astryxdesign/core/Section';
import { Heading, Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import type { ReactNode } from 'react';
import type { Check, Decision } from './api';
import { formatUsd } from './format';

/** A refund and how it does on each rule. */
export function Slip({ title, detail, checks, failed = 'purple', children }: {
  title: string;
  detail: string;
  checks: Check[];
  /** The color of rules that did not pass. */
  failed?: 'purple' | 'red';
  /** The decision, or the buttons to make it. */
  children: ReactNode;
}) {
  return (
    <Card padding={0}>
      <VStack gap={3} padding={5}>
        <VStack gap={1}>
          <Heading level={2} type="display-3">{title}</Heading>
          <Text color="secondary">{detail}</Text>
        </VStack>
        <List density="compact" edge="flush" hasDividers>
          {checks.map(({ rule, value, passed }) => (
            <ListItem
              key={rule}
              label={rule}
              endContent={passed ? <Text weight="semibold" hasTabularNumbers>{value}</Text> : <Token label={value} color={failed} />}
            />
          ))}
        </List>
      </VStack>
      {children}
    </Card>
  );
}

const VERDICTS = {
  refunded: { variant: 'returned', text: 'Refunded automatically' },
  already_refunded: { variant: 'returned', text: 'Already refunded' },
  escalated: { variant: 'staff', text: 'Sent to staff for a decision' },
  rejected: { variant: 'declined', text: 'Not refunded' },
} as const;

export function DecisionSlip({ decision }: { decision: Decision }) {
  const { variant, text } = VERDICTS[decision.outcome];
  return (
    <Slip
      title={`Refund ${formatUsd(decision.amount)}`}
      detail={`Transfer to ${decision.counterparty}, ${decision.transaction_id}`}
      checks={decision.checks}
      failed={variant === 'declined' ? 'red' : 'purple'}>
      <Section variant={variant} paddingInline={5} paddingBlock={3}>
        <VStack gap={0}>
          <Text type="large" weight="semibold" color="inherit">{text}</Text>
          {variant === 'declined' && <Text color="inherit">{decision.reason}</Text>}
        </VStack>
      </Section>
    </Slip>
  );
}
