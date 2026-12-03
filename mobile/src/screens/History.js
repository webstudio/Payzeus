import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../api';
import { C, money, useR } from '../theme';
import { Btn, Card, Chips, Field, Muted, T, TxnList } from '../ui';

const FILTERS = [['', 'All'], ['p2p_in,bank_in,remittance_in', 'Money in', 'arrow-down'], ['p2p_out,bank_out', 'Transfers', 'arrow-up'], ['card', 'Card', 'card-outline'], ['bill,topup', 'Bills', 'receipt-outline'], ['fx', 'Exchange', 'swap-horizontal']];

export default function History() {
  const { pad, maxW } = useR();
  const [type, setType] = useState('');
  const [q, setQ] = useState('');
  const [items, setItems] = useState(null);
  const [more, setMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (offset = 0) => {
    const p = new URLSearchParams({ limit: '30', offset: String(offset), ...(type && { type }), ...(q && { q }) });
    const d = await api(`/transactions?${p.toString()}`);
    setItems((prev) => (offset ? [...prev, ...d.transactions] : d.transactions));
    setMore(d.transactions.length === 30);
  }, [type, q]);
  useEffect(() => { const t = setTimeout(() => load(0).catch(() => {}), 300); return () => clearTimeout(t); }, [load]);

  const sumIn = (items || []).filter((t) => t.direction === 'in' && t.currency === 'PKR').reduce((a, t) => a + t.amount, 0);
  const sumOut = (items || []).filter((t) => t.direction === 'out' && t.currency === 'PKR').reduce((a, t) => a + t.amount, 0);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['bottom']}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(0).catch(() => {}); setRefreshing(false); }} />}>
        <View style={{ width: '100%', maxWidth: maxW, alignSelf: 'center', padding: pad, paddingTop: 4 }}>
          <Field icon="search" placeholder="Search name or reference" value={q} onChangeText={setQ} style={{ marginBottom: 4 }} />
          <Chips items={FILTERS} value={type} onChange={setType} />
          {!!items?.length && (
            <View style={{ flexDirection: 'row', gap: 10, marginVertical: 6 }}>
              <Card style={{ flex: 1, marginBottom: 8, padding: 14 }}><Muted>Money in</Muted><T v="num" color={C.in} numberOfLines={1} adjustsFontSizeToFit>{money(sumIn)}</T></Card>
              <Card style={{ flex: 1, marginBottom: 8, padding: 14 }}><Muted>Money out</Muted><T v="num" numberOfLines={1} adjustsFontSizeToFit>{money(sumOut)}</T></Card>
            </View>
          )}
          <Card style={{ paddingTop: 4 }}>
            <TxnList items={items} />
            {more && items?.length > 0 && <Btn kind="ghost" small title="Load more" onPress={() => load(items.length)} style={{ marginTop: 10 }} />}
          </Card>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
