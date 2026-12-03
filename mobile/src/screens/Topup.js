import { useEffect, useState } from 'react';
import { api, post } from '../api';
import { useAuth, useUi } from '../context';
import { money, phoneLocal } from '../theme';
import { AmountInput, Btn, Card, Chips, Err, Field, Screen, Success } from '../ui';

export default function Topup({ navigation }) {
  const { user, refresh } = useAuth();
  const { askPin } = useUi();
  const [ops, setOps] = useState({ operators: [], amounts: [] });
  const [mobile, setMobile] = useState(user.phone.startsWith('+92') ? phoneLocal(user.phone) : '');
  const [op, setOp] = useState('');
  const [amount, setAmount] = useState('');
  const [done, setDone] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { api('/operators').then(setOps); }, []);

  if (done) return <Screen><Success title="Top-up successful" amount={money(done.amount)} subtitle={`${done.title} · ${done.subtitle}`} onDone={() => navigation.goBack()} /></Screen>;

  return (
    <Screen>
      <Card>
        <Field label="Mobile number" keyboardType="phone-pad" value={mobile} onChangeText={setMobile} placeholder="03XX XXXXXXX" />
        <Chips items={[['', 'Auto-detect'], ...ops.operators.map((o) => [o.id, o.name])]} value={op} onChange={setOp} />
        <AmountInput value={amount} onChange={setAmount} />
        <Chips items={ops.amounts.map((a) => [String(a), `Rs. ${a}`])} value={amount} onChange={setAmount} />
        <Err>{err}</Err>
        <Btn title="Top up" style={{ marginTop: 8 }} disabled={!amount || mobile.length < 11} onPress={async () => {
          setErr('');
          const pin = await askPin(`Top up Rs. ${Number(amount).toLocaleString()}`, mobile); if (!pin) return;
          try { const d = await post('/topups', { mobile, operatorId: op || undefined, amount, pin }); setDone(d.transaction); refresh(); } catch (e) { setErr(e.message); }
        }} />
      </Card>
    </Screen>
  );
}
