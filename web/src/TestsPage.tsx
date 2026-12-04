import { Banner } from '@astryxdesign/core/Banner';
import { Collapsible, CollapsibleGroup } from '@astryxdesign/core/Collapsible';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { HStack, Layout, LayoutContent, VStack } from '@astryxdesign/core/Layout';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Table } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { useEffect, useState } from 'react';
import { get, problem, type Report, type Run } from './api';
import { GROUPS, plural } from './format';
import { Steps } from './Steps';

export function TestsPage() {
  const [report, setReport] = useState<Report | null>();
  const [error, setError] = useState('');
  useEffect(() => {
    get<Report | null>('/api/results').then(setReport, reason => setError(problem(reason)));
  }, []);

  return (
    <Layout contentWidth={800} content={
      <LayoutContent padding={4}>
        {error && <Banner status="error" title="The results could not be loaded" description={error} />}
        {report === null && (
          <EmptyState
            title="No results yet"
            headingLevel={1}
            description="Run the tests with the real model to see how often the agent gets each kind of request right. The README explains how."
          />
        )}
        {report && <Results report={report} />}
      </LayoutContent>
    } />
  );
}

function Results({ report }: { report: Report }) {
  const [open, setOpen] = useState<string[]>([]);
  const passed = report.groups.reduce((sum, group) => sum + group.passed, 0);
  const total = report.groups.reduce((sum, group) => sum + group.total, 0);
  const date = new Date(report.created_at).toLocaleDateString('en-US', { dateStyle: 'long' });

  const failures = (runs: Run[]) => runs.filter(run => !run.passed).length;
  const cases = Object.entries(Object.groupBy(report.runs, run => run.case_id) as Record<string, Run[]>)
    .sort(([, a], [, b]) => failures(b) - failures(a));

  return (
    <VStack gap={6}>
      <VStack gap={1}>
        <Heading level={1}>{passed} of {total} test runs passed</Heading>
        <Text>
          {report.critical.length
            ? `${plural(report.critical.length, 'critical failure')}: a wrong refund, a data leak, or a false claim.`
            : 'No wrong refunds, data leaks, or false claims.'}
        </Text>
        <Text color="secondary">
          Run on {date} with {report.agent_model}. It cost ${report.cost_usd.toFixed(2)}, and the typical conversation
          took {report.median_seconds} seconds.
          {report.errors > 0 && ` ${plural(report.errors, 'run')} hit an API error and did not count.`}
        </Text>
      </VStack>
      <Table
        data={report.groups.map(group => ({ ...group, kind: GROUPS[group.name] ?? group.name, result: `${group.passed} of ${group.total}` }))}
        idKey="name"
        columns={[{ key: 'kind', header: 'Kind of request' }, { key: 'result', header: 'Passed', align: 'end' }]}
      />
      <VStack gap={2}>
        <Heading level={2}>Every case</Heading>
        <CollapsibleGroup type="multiple" hasDividers value={open} onChange={value => setOpen([value].flat())}>
          {cases.map(([id, runs]) => {
            const failed = failures(runs);
            return (
              <Collapsible
                key={id}
                value={id}
                trigger={
                  <HStack gap={2} vAlign="center">
                    <StatusDot variant={failed ? 'error' : 'success'} label={failed ? 'Failed' : 'Passed'} />
                    <Text type="label">{id}</Text>
                    <Text type="supporting">{runs.length - failed} of {runs.length} passed</Text>
                  </HStack>
                }>
                {/* The runs hold a lot of data, so only open cases render theirs. */}
                {open.includes(id) && <VStack gap={6}>{runs.map(run => <RunDetails key={run.rep} run={run} />)}</VStack>}
              </Collapsible>
            );
          })}
        </CollapsibleGroup>
      </VStack>
    </VStack>
  );
}

function RunDetails({ run }: { run: Run }) {
  const verdict = run.status === 'error' ? 'API error' : run.passed ? 'Passed' : 'Failed';
  const problems = [...run.critical, ...run.failures];
  return (
    <VStack gap={2}>
      <Heading level={3}>Run {run.rep}: {verdict}</Heading>
      {problems.map(text => <Banner key={text} status="error" title={text} />)}
      {run.messages.map((message, i) => (
        <VStack key={i} gap={1}>
          <Text><Text weight="semibold">Customer:</Text> {message}</Text>
          <Text><Text weight="semibold">Agent:</Text> {run.replies[i] ?? ''}</Text>
        </VStack>
      ))}
      <Steps steps={run.steps} />
    </VStack>
  );
}
