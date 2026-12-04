import { AppShell } from '@astryxdesign/core/AppShell';
import { Banner } from '@astryxdesign/core/Banner';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { Selector } from '@astryxdesign/core/Selector';
import { TopNav, TopNavHeading, TopNavItem } from '@astryxdesign/core/TopNav';
import { useEffect, useState } from 'react';
import { get, problem, type Customer } from './api';
import { ChatPage } from './ChatPage';
import { StaffPage } from './StaffPage';
import { TestsPage } from './TestsPage';
import { useConversation } from './useConversation';

const VIEWS = { chat: 'Chat', staff: 'Staff', tests: 'Tests' };
type View = keyof typeof VIEWS;

/** The view named in the address, or null for other anchors such as the skip link. */
const viewInAddress = () => {
  const name = location.hash.slice(1);
  return name in VIEWS ? (name as View) : null;
};

function useView() {
  const [view, setView] = useState<View>(() => viewInAddress() ?? 'chat');
  useEffect(() => {
    const follow = () => setView(current => viewInAddress() ?? (location.hash ? current : 'chat'));
    addEventListener('hashchange', follow);
    return () => removeEventListener('hashchange', follow);
  }, []);
  return view;
}

export function App() {
  const view = useView();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerId, setCustomerId] = useState('');
  const [error, setError] = useState('');
  const isWide = useMediaQuery('(min-width: 900px)');
  // Kept here so that the conversation survives a visit to another page.
  const chat = useConversation(customerId);

  const load = () => get<Customer[]>('/api/customers').then(
    list => { setCustomers(list); setCustomerId(id => id || list[0].id); setError(''); },
    reason => setError(problem(reason)),
  );
  // Refunds change balances, both in the chat and on the Staff page.
  const decisionCount = chat.items.filter(item => item.kind === 'decision').length;
  useEffect(() => { load(); }, [view, decisionCount]);

  const customer = customers.find(({ id }) => id === customerId);
  return (
    <AppShell
      variant="section"
      banner={error && <Banner status="error" container="section" title="The customers could not be loaded" description={error} />}
      topNav={
        <TopNav
          heading={<TopNavHeading heading="Demo Wallet support" />}
          startContent={Object.entries(VIEWS).map(([id, label]) => (
            <TopNavItem key={id} label={label} href={`#${id}`} isSelected={id === view} />
          ))}
          endContent={view === 'chat' && customer && (
            <Selector
              label="Signed in as"
              isLabelHidden
              value={customerId}
              options={customers.map(({ id, name }) => ({ value: id, label: name }))}
              renderValue={({ label }) => (isWide ? `Signed in as ${label}` : label)}
              isDisabled={chat.busy}
              onChange={id => { setCustomerId(id); chat.restart(); }}
            />
          )}
        />
      }>
      {view === 'chat' && customer && <ChatPage customer={customer} chat={chat} onReset={() => chat.reset().then(load)} />}
      {view === 'staff' && <StaffPage />}
      {view === 'tests' && <TestsPage />}
    </AppShell>
  );
}
