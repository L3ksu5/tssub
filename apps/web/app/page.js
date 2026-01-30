'use client';

import React from 'react';
import { useInitData, useWebApp } from '@tma.js/sdk-react';
import { apiFetch } from '../lib/api';

function Card({ children }) {
  return (
    <div style={{
      background: 'rgba(255,255,255,0.06)',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: 18,
      padding: 14
    }}>
      {children}
    </div>
  );
}

function Button({ children, onClick, disabled }) {
  return (
    <button disabled={disabled} onClick={onClick} style={{
      width: '100%',
      border: 0,
      borderRadius: 16,
      padding: '12px 14px',
      fontWeight: 700,
      background: disabled ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.14)',
      color: 'white',
      opacity: disabled ? 0.7 : 1
    }}>
      {children}
    </button>
  );
}

export default function Home() {
  const webApp = useWebApp();
  const initData = useInitData();

  const [profile, setProfile] = React.useState(null);
  const [items, setItems] = React.useState([]);
  const [loading, setLoading] = React.useState(true);

  const [form, setForm] = React.useState({
    title: '',
    amountRub: '',
    nextChargeAt: new Date().toISOString().slice(0, 10)
  });

  async function boot() {
    setLoading(true);
    try {
      const me = await apiFetch('/v1/me/sync', { initData, method: 'POST' });
      setProfile(me.profile);

      const subs = await apiFetch('/v1/subscriptions', { initData });
      setItems(subs.items);
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => {
    if (!initData) return;
    webApp?.ready();
    boot();
  }, [initData]);

  async function addSub() {
    const amountCents = Math.round(Number(form.amountRub) * 100);
    const payload = {
      title: form.title,
      amountCents,
      currency: 'RUB',
      billingPeriod: 'monthly',
      nextChargeAt: new Date(form.nextChargeAt).toISOString()
    };
    await apiFetch('/v1/subscriptions', { initData, method: 'POST', body: payload });
    setForm({ title: '', amountRub: '', nextChargeAt: new Date().toISOString().slice(0, 10) });
    await boot();
  }

  const totalRub = items.reduce((acc, s) => acc + (s.currency === 'RUB' ? s.amountCents : 0), 0) / 100;
  const canAdd = form.title.trim().length > 0 && Number(form.amountRub) > 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>TSSub</div>
          <div style={{ opacity: 0.7, fontSize: 13 }}>Учёт подписок в Telegram</div>
        </div>
        {profile && (
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontWeight: 800 }}>🔥 {profile.streak}</div>
            <div style={{ opacity: 0.7, fontSize: 12 }}>{profile.points} pts</div>
          </div>
        )}
      </div>

      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <div style={{ fontWeight: 800, fontSize: 16 }}>Активные подписки</div>
          <div style={{ opacity: 0.8 }}>{items.length}</div>
        </div>
        <div style={{ marginTop: 8, opacity: 0.85, fontSize: 13 }}>
          Сумма (RUB, MVP): <b>{totalRub.toFixed(0)} ₽</b>
        </div>
      </Card>

      <Card>
        <div style={{ fontWeight: 800, marginBottom: 10 }}>Добавить подписку</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <input placeholder="Название (Netflix, Spotify...)"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            style={inpStyle()}
          />
          <input placeholder="Сумма (₽)"
            value={form.amountRub}
            onChange={(e) => setForm({ ...form, amountRub: e.target.value })}
            inputMode="decimal"
            style={inpStyle()}
          />
          <input type="date"
            value={form.nextChargeAt}
            onChange={(e) => setForm({ ...form, nextChargeAt: e.target.value })}
            style={inpStyle()}
          />
          <Button disabled={!canAdd} onClick={addSub}>Добавить</Button>
        </div>
      </Card>

      <Card>
        <div style={{ fontWeight: 800, marginBottom: 10 }}>Список</div>
        {loading ? (
          <div style={{ opacity: 0.7 }}>Загрузка…</div>
        ) : items.length === 0 ? (
          <div style={{ opacity: 0.7 }}>Пока пусто. Добавь первую подписку 👇</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {items.map(s => (
              <div key={s.id} style={{
                padding: 12,
                borderRadius: 16,
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.08)'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <div style={{ fontWeight: 800 }}>{s.title}</div>
                  <div style={{ fontWeight: 800 }}>{(s.amountCents / 100).toFixed(0)} {s.currency}</div>
                </div>
                <div style={{ opacity: 0.75, fontSize: 12, marginTop: 6 }}>
                  След. списание: {new Date(s.nextChargeAt).toLocaleDateString('ru-RU')}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div style={{ opacity: 0.55, fontSize: 12, textAlign: 'center', padding: '8px 0' }}>
        MVP • дальше добавим магазин подписок и авто-добавление после покупки
      </div>
    </div>
  );
}

function inpStyle() {
  return {
    width: '100%',
    borderRadius: 14,
    border: '1px solid rgba(255,255,255,0.10)',
    background: 'rgba(0,0,0,0.25)',
    color: 'white',
    padding: '12px 12px',
    outline: 'none'
  };
}
