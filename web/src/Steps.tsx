import { CodeBlock } from '@astryxdesign/core/CodeBlock';
import { Collapsible, CollapsibleGroup } from '@astryxdesign/core/Collapsible';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Text } from '@astryxdesign/core/Text';
import type { Step } from './api';
import { describe } from './format';

const DOTS = {
  neutral: { variant: 'neutral', label: 'Done' },
  good: { variant: 'success', label: 'Approved' },
  staff: { variant: 'staff', label: 'With support staff' },
  bad: { variant: 'error', label: 'Not approved' },
} as const;

/** What the agent did, in order. Each step opens to show the data behind it. */
export function Steps({ steps }: { steps: Step[] }) {
  return (
    <CollapsibleGroup type="multiple" hasDividers density="compact">
      {steps.map((step, i) => {
        const { title, detail, tone } = describe(step);
        return (
          <Collapsible
            key={i}
            value={String(i)}
            trigger={
              <HStack gap={2} vAlign="center">
                <StatusDot {...DOTS[tone]} />
                <VStack gap={0}>
                  <Text type="label">{title}</Text>
                  {detail && <Text type="supporting">{detail}</Text>}
                </VStack>
              </HStack>
            }>
            <CodeBlock
              code={JSON.stringify({ input: step.input, result: step.result }, null, 2)}
              language="json"
              size="sm"
              width="100%"
              isWrapped
            />
          </Collapsible>
        );
      })}
    </CollapsibleGroup>
  );
}
