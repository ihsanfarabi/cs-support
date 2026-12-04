import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { HStack, Layout, LayoutContent, VStack } from '@astryxdesign/core/Layout';
import { List, ListItem } from '@astryxdesign/core/List';
import { Heading, Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import { useEffect, useRef, useState } from 'react';
import { api, get, problem, type Review } from './api';
import { formatUsd, plural } from './format';
import { Slip } from './Slip';

const summary = (review: Review) => `Refund ${review.customer} ${formatUsd(review.amount)}`;

const details = (review: Review) => {
  const date = new Date(review.created_at).toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
  return `Transfer to ${review.counterparty}, ${date}, ${review.transaction_id}, ticket ${review.ticket_id}`;
};

export function StaffPage() {
  const [reviews, setReviews] = useState<Review[]>();
  const [error, setError] = useState('');
  const [choice, setChoice] = useState<{ review: Review; approve: boolean }>();
  const [isSaving, setIsSaving] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  const load = () => get<Review[]>('/api/reviews').then(setReviews, reason => setError(problem(reason)));
  useEffect(() => { load(); }, []);

  async function decide() {
    if (!choice) return;
    setIsSaving(true);
    setError('');
    try {
      await api(`/api/reviews/${choice.review.transaction_id}`, { approve: choice.approve });
    } catch (reason) {
      setError(problem(reason));
    }
    await load();
    setIsSaving(false);
    setChoice(undefined);
    // The button that opened the dialog is gone.
    requestAnimationFrame(() => heading.current?.focus());
  }

  const waiting = reviews?.filter(review => !review.decision) ?? [];
  const decided = reviews?.filter(review => review.decision) ?? [];
  return (
    <Layout contentWidth={800} content={
      <LayoutContent padding={4}>
        <VStack gap={6}>
          {reviews && (
            <VStack gap={1}>
              <Heading level={1} ref={heading} tabIndex={-1}>
                {waiting.length ? `${plural(waiting.length, 'refund')} to review` : 'No refunds to review'}
              </Heading>
              <Text color="secondary">Refunds over $1,000.00 or more than 30 days old need your decision.</Text>
            </VStack>
          )}
          {error && <Banner status="error" title={reviews ? 'The decision was not saved' : 'The refunds could not be loaded'} description={error} />}
          {waiting.map(review => (
            <Slip key={review.transaction_id} title={summary(review)} detail={details(review)} checks={review.checks}>
              <HStack gap={2} paddingInline={5} paddingBlockEnd={5}>
                <Button label="Refund" variant="primary" onClick={() => setChoice({ review, approve: true })} />
                <Button label="Decline" onClick={() => setChoice({ review, approve: false })} />
              </HStack>
            </Slip>
          ))}
          {decided.length > 0 && (
            <List hasDividers edge="flush" header={<Heading level={2}>Decided</Heading>}>
              {decided.map(review => (
                <ListItem
                  key={review.transaction_id}
                  label={summary(review)}
                  description={<Text type="supporting">{details(review)}</Text>}
                  endContent={review.decision === 'approved' ? <Token label="Refunded" color="green" /> : <Token label="Declined" color="red" />}
                />
              ))}
            </List>
          )}
        </VStack>
        {choice && (
          <AlertDialog
            isOpen
            onOpenChange={isOpen => { if (!isOpen && !isSaving) setChoice(undefined); }}
            title={choice.approve ? `${summary(choice.review)}?` : `Decline ${choice.review.customer}’s refund?`}
            description={choice.approve
              ? `The money goes back to ${choice.review.customer}’s balance. You can’t undo this.`
              : `${choice.review.customer} will not get ${formatUsd(choice.review.amount)} back. You can’t undo this.`}
            actionLabel={choice.approve ? 'Refund' : 'Decline'}
            actionVariant={choice.approve ? 'primary' : 'destructive'}
            isActionLoading={isSaving}
            onAction={decide}
          />
        )}
      </LayoutContent>
    } />
  );
}
