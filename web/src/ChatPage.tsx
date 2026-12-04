import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import {
  ChatComposer, ChatComposerInput, ChatLayout, ChatMessage, ChatMessageBubble, ChatMessageList, ChatSendButton,
  ChatSystemMessage,
} from '@astryxdesign/core/Chat';
import { Drawer, DrawerHeader } from '@astryxdesign/core/Drawer';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { HStack, Layout, LayoutContent, LayoutPanel, VStack } from '@astryxdesign/core/Layout';
import { Heading, Text } from '@astryxdesign/core/Text';
import { useState } from 'react';
import type { Customer } from './api';
import { Balance } from './Balance';
import type { Item, Turn } from './conversation';
import { IDEAS } from './format';
import { DecisionSlip } from './Slip';
import { Steps } from './Steps';
import type { Chat } from './useConversation';

const MAX_LENGTH = 2000;

export function ChatPage({ customer, chat, onReset }: { customer: Customer; chat: Chat; onReset: () => void }) {
  const [text, setText] = useState('');
  const [areStepsOpen, setAreStepsOpen] = useState(false);
  const isWide = useMediaQuery('(min-width: 900px)');
  const stepCount = chat.turns.reduce((sum, turn) => sum + turn.steps.length, 0);

  // Wide screens show the decisions beside the chat, and narrow ones inside it.
  const decisions = chat.items.flatMap(item => (item.kind === 'decision' ? [item.decision] : []));
  const messages = isWide ? chat.items.filter(item => item.kind !== 'decision') : chat.items;

  const isTooLong = text.trim().length > MAX_LENGTH;
  const cannotSend = chat.busy || chat.closed || isTooLong;

  const composer = (
    <ChatComposer
      value={text}
      onChange={setText}
      onSubmit={chat.send}
      status={isTooLong ? { type: 'error', message: 'Messages can have up to 2,000 characters.' } : undefined}
      input={
        <ChatComposerInput
          placeholder="Describe the problem"
          label="Message"
          isDisabled={chat.closed}
          pasteAsToken={false}
          // Sending clears the box, so stop Enter while the message can't be sent.
          onKeyDown={event => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && cannotSend) event.preventDefault();
          }}
        />
      }
      sendButton={<ChatSendButton isDisabled={cannotSend || !text.trim()} />}
      footerActions={
        <>
          <Button label="New chat" variant="ghost" size="sm" isDisabled={chat.busy} onClick={chat.restart} />
          <Button label="Reset demo data" variant="ghost" size="sm" isDisabled={chat.busy} onClick={onReset} />
        </>
      }
    />
  );

  const ideas = (
    <EmptyState
      title={`What does ${customer.name} need help with?`}
      headingLevel={2}
      actions={
        <VStack gap={2} hAlign="center">
          {(IDEAS[customer.id] ?? []).map(idea => <Button key={idea} label={idea} onClick={() => chat.send(idea)} />)}
        </VStack>
      }
    />
  );

  return (
    <>
      <Layout
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <VStack height="100%">
              {!isWide && (
                <HStack padding={4} hAlign="between" vAlign="center" wrap="wrap" gap={2} style={{ background: 'var(--color-background-body)' }}>
                  <Balance customer={customer} isLarge={false} />
                  {stepCount > 0 && <Button label={`Agent steps (${stepCount})`} size="sm" onClick={() => setAreStepsOpen(true)} />}
                </HStack>
              )}
              <ChatLayout composer={composer} emptyState={ideas} style={{ flex: 1, minHeight: 0, width: '100%', maxWidth: 800, marginInline: 'auto' }}>
                {chat.items.length > 0 && (
                  <ChatMessageList isStreaming={chat.busy}>
                    {messages.map((item, i) => <Message key={i} item={item} onRetry={() => chat.send(null)} />)}
                    {chat.busy && <ChatSystemMessage>Looking into it…</ChatSystemMessage>}
                  </ChatMessageList>
                )}
              </ChatLayout>
            </VStack>
          </LayoutContent>
        }
        end={isWide && (
          <LayoutPanel width="45%" padding={6} label="Balance and refunds" role="complementary" style={{ background: 'var(--color-background-body)' }}>
            <VStack gap={6} style={{ maxWidth: 560, marginInline: 'auto' }}>
              <Balance customer={customer} isLarge />
              {decisions.length
                ? decisions.toReversed().map((decision, i) => <DecisionSlip key={decisions.length - i} decision={decision} />)
                : <Text color="secondary">When {customer.name} asks for a refund, the decision and the rules behind it appear here.</Text>}
              {stepCount > 0 && (
                <VStack gap={4}>
                  <Heading level={2}>Agent steps</Heading>
                  <Turns turns={chat.turns} />
                </VStack>
              )}
            </VStack>
          </LayoutPanel>
        )}
      />
      <Drawer label="Agent steps" isOpen={areStepsOpen && !isWide} onOpenChange={setAreStepsOpen} padding={0}>
        <DrawerHeader title="Agent steps" onOpenChange={setAreStepsOpen} />
        <VStack gap={4} padding={4}><Turns turns={chat.turns} /></VStack>
      </Drawer>
    </>
  );
}

function Turns({ turns }: { turns: Turn[] }) {
  if (!turns.length) return <Text color="secondary">Each step appears here while the agent works.</Text>;
  return turns.map((turn, i) => (
    <VStack key={i} gap={2}>
      <Text type="supporting">“{turn.question}”</Text>
      <Steps steps={turn.steps} />
    </VStack>
  ));
}

function Message({ item, onRetry }: { item: Item; onRetry: () => void }) {
  switch (item.kind) {
    case 'customer':
      return <ChatMessage sender="user"><ChatMessageBubble style={{ whiteSpace: 'pre-wrap' }}>{item.text}</ChatMessageBubble></ChatMessage>;
    case 'reply':
      // Plain text on purpose: replies can repeat text written by other people, so links and images must not render.
      return <ChatMessage sender="assistant"><ChatMessageBubble variant="ghost" style={{ whiteSpace: 'pre-wrap' }}>{item.text}</ChatMessageBubble></ChatMessage>;
    case 'closed':
      return <ChatSystemMessage>This conversation is closed. Start a new one to continue.</ChatSystemMessage>;
    case 'decision':
      return (
        <ChatMessage sender="assistant">
          <ChatMessageBubble variant="ghost" width="100%"><DecisionSlip decision={item.decision} /></ChatMessageBubble>
        </ChatMessage>
      );
    case 'ticket':
      return <Notice status="info" title={`Ticket ${item.ticketId} created`} description="Our support team will review it." />;
    case 'error':
      return (
        <Notice
          status="error"
          title="Message not answered"
          description={item.message}
          endContent={item.canRetry && <Button label="Try again" size="sm" onClick={onRetry} />}
        />
      );
  }
}

function Notice(props: React.ComponentProps<typeof Banner>) {
  return (
    <ChatMessage sender="assistant">
      <ChatMessageBubble variant="ghost" width="100%"><Banner {...props} /></ChatMessageBubble>
    </ChatMessage>
  );
}
