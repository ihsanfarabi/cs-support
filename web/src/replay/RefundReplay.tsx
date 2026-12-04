// Adapted from the Astryx form-wizard template.
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Collapsible, CollapsibleGroup } from '@astryxdesign/core/Collapsible';
import { HStack, Layout, LayoutContent, LayoutFooter, LayoutHeader, VStack } from '@astryxdesign/core/Layout';
import { Section } from '@astryxdesign/core/Section';
import { Step, Stepper } from '@astryxdesign/core/Stepper';
import { Heading, Text } from '@astryxdesign/core/Text';
import { Theme } from '@astryxdesign/core/theme';
import { themes } from '../astryx-themes';
import { formatUsd } from '../format';
import { Steps } from '../Steps';
import { recording } from './recording';

const stages = ['Request', 'Decisions', 'Reply'];
const transactions = recording.steps.flatMap(step => step.result.transactions ?? []);
const policy = recording.steps.find(step => step.tool === 'read_policy')!.result.text!;

export default function RefundReplay() {
  const [stage, setStage] = useState(0);
  return (
    <Theme theme={themes.wallet}>
      <Layout contentWidth={720} padding={5} defaultHasDividers
        header={<LayoutHeader>
          <VStack gap={4}>
            <VStack gap={1}>
              <Text type="supporting">Wallet Support · Recorded USD demo</Text>
              <Heading level={1}>Two failed transfers</Heading>
              <Text color="secondary">Follow one refund request from the customer’s message to the backend decisions.</Text>
            </VStack>
            <Stepper activeStep={stage} onStepClick={setStage} label="Replay progress" indicatorPosition="on-track">
              {stages.map((label, index) => <Step key={label} step={index} label={label} />)}
            </Stepper>
          </VStack>
        </LayoutHeader>}
        content={<LayoutContent role="main">
          {stage === 0 && <VStack gap={4}>
            <Heading level={2}>Customer request</Heading>
            <Card padding={4}><Text type="large">“{recording.request}”</Text></Card>
            <Text>Both transfers failed on 2 December and both amounts left the customer’s balance. Which payment can the backend return immediately?</Text>
            {transactions.map(tx => <VStack key={tx.id} gap={0}>
              <Text weight="semibold">{formatUsd(tx.amount)} to {tx.counterparty}</Text>
              <Text type="supporting">{tx.id} · {tx.date}</Text>
            </VStack>)}
            <CollapsibleGroup type="multiple">
              <Collapsible value="policy" trigger="Read the failed-transfer policy">
                <VStack gap={2}>{policy.split('\n').filter(Boolean).map(line =>
                  <Text key={line}>{line.replace(/^- /, '')}</Text>)}</VStack>
              </Collapsible>
            </CollapsibleGroup>
          </VStack>}
          {stage === 1 && <VStack gap={4}>
            <Heading level={2}>Refund decisions</Heading>
            {recording.steps.filter(step => step.tool === 'request_refund').map(step => {
              const tx = transactions.find(tx => tx.id === step.input.transaction_id)!;
              const credited = step.result.outcome === 'refunded';
              return <Card key={tx.id} padding={0}>
                <VStack gap={1} padding={4}>
                  <Text type="supporting">{tx.id} · {tx.counterparty}</Text>
                  <Heading level={3} type="display-3">{formatUsd(tx.amount)}</Heading>
                  <Text>{step.result.reason}</Text>
                </VStack>
                <Section variant={credited ? 'returned' : 'staff'} paddingInline={4} paddingBlock={2}>
                  <Text color="inherit" weight="semibold">{credited ? 'Credited to balance' : `Pending staff review · Ticket #${step.result.ticket_id}`}</Text>
                </Section>
              </Card>;
            })}
            <Heading level={3}>Recorded tool calls</Heading>
            <Steps steps={recording.steps} />
          </VStack>}
          {stage === 2 && <VStack gap={4}>
            <Heading level={2}>What the customer heard</Heading>
            <Card padding={4}><VStack gap={3}>
              {recording.reply.split('\n').filter(Boolean).map(line => <Text key={line}>{line}</Text>)}
            </VStack></Card>
            <Text type="supporting">Saved evaluation · mixed-two-failures · run 2 · synthetic wallet data</Text>
          </VStack>}
        </LayoutContent>}
        footer={<LayoutFooter><HStack wrap="wrap" gap={2}>
          {stage > 0 && <Button label="Back" onClick={() => setStage(stage - 1)} />}
          <Button variant="primary" label={['See refund decisions', 'Read the agent’s reply', 'Replay from start'][stage]}
            onClick={() => setStage((stage + 1) % stages.length)} />
        </HStack></LayoutFooter>}
      />
    </Theme>
  );
}
