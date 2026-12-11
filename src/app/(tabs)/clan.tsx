import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import {
  answerInvite,
  cancelJoinRequest,
  clanMembers,
  clanOpenRequests,
  decideJoinRequest,
  inviteToClan,
  leaveClan,
  myClan,
  myInvites,
  myJoinRequest,
  type ClanMember,
  type MyClan,
  type MyInvite,
  type MyJoinRequest,
  type OpenRequest,
} from '@/features/clans/api';
import { friendlyError, useProfile } from '@/features/profile/ProfileProvider';
import { colors, radius } from '@/theme';

function Avatar({ uri }: { uri: string | null }) {
  return uri ? <Image source={{ uri }} style={styles.avatar} /> : <View style={styles.avatar} />;
}

// Mijn clan: leden, aanvragen (leider), uitnodigingen en verlaten.
export default function ClanScreen() {
  const { profile } = useProfile();
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clan, setClan] = useState<MyClan | null>(null);
  const [members, setMembers] = useState<ClanMember[]>([]);
  const [open, setOpen] = useState<OpenRequest[]>([]);
  const [invites, setInvites] = useState<MyInvite[]>([]);
  const [request, setRequest] = useState<MyJoinRequest | null>(null);
  const [inviteName, setInviteName] = useState('');
  const [choosingSuccessor, setChoosingSuccessor] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      const c = await myClan();
      setClan(c);
      if (c) {
        const [m, o] = await Promise.all([clanMembers(c.id), c.is_leader ? clanOpenRequests(c.id) : Promise.resolve([])]);
        setMembers(m);
        setOpen(o);
      } else {
        setMembers([]);
        setOpen([]);
      }
      const [inv, req] = await Promise.all([myInvites(), myJoinRequest()]);
      setInvites(inv);
      setRequest(req);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setLoaded(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  /** Voert een actie uit, toont een eventuele fout en laadt daarna alles opnieuw. */
  async function run(title: string, action: () => Promise<unknown>) {
    setBusy(true);
    try {
      await action();
      await load();
    } catch (e) {
      Alert.alert(title, friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  function onAnswerInvite(inv: MyInvite, accept: boolean) {
    const go = () => run('Uitnodiging beantwoorden mislukt', () => answerInvite(inv.request_id, accept));
    if (accept && clan) {
      Alert.alert('Je verlaat je huidige clan', `Je zit nu in ${clan.name}. Als je ${inv.clan_name} accepteert, verlaat je die.`, [
        { text: 'Annuleren', style: 'cancel' },
        { text: 'Ja, accepteer', onPress: go },
      ]);
    } else {
      go();
    }
  }

  function onLeave() {
    if (!clan) return;
    if (clan.is_leader && members.length > 1) {
      setChoosingSuccessor(true);
      return;
    }
    Alert.alert('Clan verlaten?', clan.member_count <= 1 ? 'Je bent het enige lid: de clan wordt opgeheven.' : `Je verlaat ${clan.name}.`, [
      { text: 'Annuleren', style: 'cancel' },
      {
        text: 'Ja, verlaat',
        style: 'destructive',
        onPress: () => run('Verlaten mislukt', () => leaveClan()),
      },
    ]);
  }

  function leaveWith(successorId?: string) {
    setChoosingSuccessor(false);
    run('Verlaten mislukt', () => leaveClan(successorId));
  }

  async function onInvite() {
    const name = inviteName.trim();
    if (!name) return;
    setBusy(true);
    try {
      await inviteToClan(name);
      setInviteName('');
      Alert.alert('Uitnodiging verstuurd', `${name} ziet de uitnodiging in de app.`);
      await load();
    } catch (e) {
      Alert.alert('Uitnodigen mislukt', friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  if (!loaded) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {!profile?.home_gym_id ? (
          <View style={styles.card}>
            <Text style={styles.meta}>
              Je hebt eerst een home gym nodig om in een clan te kunnen. Zodra je aangevraagde gym live is, kun je hier
              verder.
            </Text>
          </View>
        ) : null}

        {clan ? (
          <>
            <Text style={styles.title}>{clan.name}</Text>
            <Text style={styles.meta}>
              {clan.gym_name}
              {clan.gym_city ? `, ${clan.gym_city}` : ''} · {clan.member_count} van {clan.max_members} leden
            </Text>

            <View style={styles.card}>
              <Text style={styles.name}>Clanscore: {clan.clan_score}</Text>
              <Text style={styles.meta}>
                {clan.clan_points} punten van alle check-ins, gedeeld door {clan.member_count} leden.
              </Text>
            </View>

            {choosingSuccessor ? (
              <View style={styles.card}>
                <Text style={styles.name}>Wie wordt de nieuwe leider?</Text>
                {members
                  .filter((m) => m.user_id !== profile?.id)
                  .map((m) => (
                    <Button
                      key={m.user_id}
                      title={m.username ?? 'Onbekend'}
                      variant="secondary"
                      onPress={() => leaveWith(m.user_id)}
                      disabled={busy}
                      fullWidth
                    />
                  ))}
                <Button title="Het langstzittende lid" onPress={() => leaveWith()} disabled={busy} fullWidth />
                <Button title="Annuleren" variant="ghost" onPress={() => setChoosingSuccessor(false)} />
              </View>
            ) : null}

            <Text style={styles.section}>Leden</Text>
            {members.map((m) => (
              <Pressable
                key={m.user_id}
                style={styles.row}
                onPress={() =>
                  m.user_id === profile?.id
                    ? router.navigate('/profile')
                    : router.push({ pathname: '/user/[id]', params: { id: m.user_id } })
                }>
                <Avatar uri={m.avatar_url} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>
                    {m.username ?? 'Onbekend'}
                    {m.is_leader ? ' · leider' : ''}
                  </Text>
                  {m.weight_kg != null ? <Text style={styles.meta}>{m.weight_kg} kg</Text> : null}
                </View>
              </Pressable>
            ))}

            {clan.is_leader ? (
              <>
                <Text style={styles.section}>Aanvragen en uitnodigingen</Text>
                {open.length === 0 ? <Text style={styles.meta}>Niets open.</Text> : null}
                {open.map((o) => (
                  <View key={o.request_id} style={styles.card}>
                    <View style={styles.row}>
                      <Avatar uri={o.avatar_url} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.name}>{o.username ?? 'Onbekend'}</Text>
                        <Text style={styles.meta}>{o.kind === 'request' ? 'Wil lid worden' : 'Uitgenodigd, wacht op antwoord'}</Text>
                      </View>
                    </View>
                    {o.kind === 'request' ? (
                      <>
                        <Button
                          title="Goedkeuren"
                          onPress={() => run('Goedkeuren mislukt', () => decideJoinRequest(o.request_id, true))}
                          disabled={busy}
                          fullWidth
                        />
                        <Button
                          title="Afwijzen"
                          variant="secondary"
                          onPress={() => run('Afwijzen mislukt', () => decideJoinRequest(o.request_id, false))}
                          disabled={busy}
                          fullWidth
                        />
                      </>
                    ) : (
                      <Button
                        title="Uitnodiging intrekken"
                        variant="secondary"
                        onPress={() => run('Intrekken mislukt', () => cancelJoinRequest(o.request_id))}
                        disabled={busy}
                        fullWidth
                      />
                    )}
                  </View>
                ))}

                <Text style={styles.section}>Speler uitnodigen</Text>
                <TextInput
                  style={styles.input}
                  value={inviteName}
                  onChangeText={setInviteName}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="gebruikersnaam"
                  placeholderTextColor={colors.textMuted}
                  editable={!busy}
                />
                <Button title="Uitnodigen" onPress={onInvite} disabled={busy || !inviteName.trim()} fullWidth />
                <Text style={styles.hint}>De speler moet bij dezelfde gym trainen.</Text>
              </>
            ) : null}
          </>
        ) : (
          <>
            <Text style={styles.title}>Mijn clan</Text>
            <Text style={styles.meta}>Je zit nog in geen clan.</Text>
          </>
        )}

        {invites.length > 0 ? <Text style={styles.section}>Uitnodigingen voor jou</Text> : null}
        {invites.map((inv) => (
          <View key={inv.request_id} style={styles.card}>
            <Text style={styles.name}>{inv.clan_name}</Text>
            <Text style={styles.meta}>
              {inv.member_count} leden
            </Text>
            <Button title="Accepteren" onPress={() => onAnswerInvite(inv, true)} disabled={busy} fullWidth />
            <Button title="Weigeren" variant="secondary" onPress={() => onAnswerInvite(inv, false)} disabled={busy} fullWidth />
          </View>
        ))}

        {request ? (
          <View style={styles.card}>
            <Text style={styles.name}>Open aanvraag</Text>
            <Text style={styles.meta}>Je wacht op de leider van {request.clan_name}.</Text>
            <Button
              title="Aanvraag intrekken"
              variant="secondary"
              onPress={() => run('Intrekken mislukt', () => cancelJoinRequest(request.request_id))}
              disabled={busy}
              fullWidth
            />
          </View>
        ) : null}

        {profile?.home_gym_id ? (
          <>
            <Button title="Clans van mijn gym" variant="secondary" onPress={() => router.push('/clans')} fullWidth />
            {!clan ? <Button title="Start een clan" onPress={() => router.push('/create-clan')} fullWidth /> : null}
          </>
        ) : null}
        {clan ? <Button title="Clan verlaten" variant="secondary" onPress={onLeave} disabled={busy} fullWidth /> : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 24, gap: 12 },
  title: { fontSize: 26, fontWeight: '800', color: colors.text },
  section: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 12 },
  error: { color: colors.danger },
  meta: { color: colors.textMuted, fontSize: 14 },
  hint: { color: colors.textMuted, fontSize: 12 },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 8,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    fontSize: 16,
  },
});
