import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { Avatar, Button, Card, Chip, Choice, Field, H2, Muted, colors, styles } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { isIsoDate, toInt } from '@/lib/format';
import { QUIZ } from '@/lib/quiz';
import { supabase, uploadPhoto } from '@/lib/supabase';
import type { Profile } from '@/lib/types';

/** Profile editor used by onboarding (first run) and Edit profile. */
export function ProfileForm({ onSaved }: { onSaved?: () => void }) {
  const { profile, refreshProfile } = useAuth();
  const p = profile as Profile;

  const [fullName, setFullName] = useState(p.full_name ?? '');
  const [age, setAge] = useState(p.age ? String(p.age) : '');
  const [gender, setGender] = useState(p.gender);
  const [occupation, setOccupation] = useState(p.occupation);
  const [orgName, setOrgName] = useState(p.org_name ?? '');
  const [city, setCity] = useState(p.city ?? '');
  const [areas, setAreas] = useState(p.areas.join(', '));
  const [mode, setMode] = useState(p.mode);
  const [budgetMin, setBudgetMin] = useState(p.budget_min ? String(p.budget_min) : '');
  const [budgetMax, setBudgetMax] = useState(p.budget_max ? String(p.budget_max) : '');
  const [moveIn, setMoveIn] = useState(p.move_in ?? '');
  const [genderPref, setGenderPref] = useState(p.gender_pref);
  const [quiz, setQuiz] = useState<Record<string, number>>(p.quiz ?? {});
  const [priorities, setPriorities] = useState<string[]>(p.priorities ?? []);
  const [bio, setBio] = useState(p.bio ?? '');
  const [avatar, setAvatar] = useState(p.avatar_url);
  const [busy, setBusy] = useState(false);

  const pickAvatar = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.6 });
    if (res.canceled) return;
    try {
      setBusy(true);
      setAvatar(await uploadPhoto(p.id, res.assets[0].uri, res.assets[0].mimeType ?? 'image/jpeg'));
    } catch (e) {
      Alert.alert('Upload failed', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const togglePriority = (key: string) =>
    setPriorities((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : cur.length >= 3 ? cur : [...cur, key]));

  const save = async () => {
    const min = toInt(budgetMin);
    const max = toInt(budgetMax);
    const missing = [
      !fullName.trim() && 'name',
      !gender && 'gender',
      !occupation && 'student or professional',
      !city.trim() && 'city',
      !mode && 'what you are looking for',
      Object.keys(quiz).length < QUIZ.length && 'all lifestyle questions',
    ].filter(Boolean);
    if (missing.length) return Alert.alert('Almost there', `Please fill in: ${missing.join(', ')}.`);
    if (min != null && max != null && min > max) return Alert.alert('Budget', 'Minimum budget is higher than maximum.');
    if (moveIn && !isIsoDate(moveIn)) return Alert.alert('Move-in date', 'Use the format YYYY-MM-DD.');
    const ageNum = toInt(age);
    if (ageNum != null && (ageNum < 16 || ageNum > 100)) return Alert.alert('Age', 'Enter an age between 16 and 100.');

    setBusy(true);
    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: fullName.trim(),
        age: ageNum,
        gender,
        occupation,
        org_name: orgName.trim() || null,
        city: city.trim(),
        areas: areas.split(',').map((a) => a.trim()).filter(Boolean),
        mode,
        budget_min: min,
        budget_max: max,
        move_in: moveIn || null,
        gender_pref: genderPref,
        quiz,
        priorities,
        bio: bio.trim() || null,
        avatar_url: avatar,
        onboarded: true,
      })
      .eq('id', p.id);
    setBusy(false);
    if (error) return Alert.alert('Could not save', error.message);
    await refreshProfile();
    onSaved?.();
  };

  return (
    <View style={{ gap: 16 }}>
      <Card>
        <H2>About you</H2>
        <Pressable onPress={pickAvatar} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Avatar uri={avatar} name={fullName} size={64} />
          <Text style={{ color: colors.primary, fontWeight: '600' }}>{avatar ? 'Change photo' : 'Add a photo'}</Text>
        </Pressable>
        <Field label="Full name" value={fullName} onChangeText={setFullName} placeholder="Your name" />
        <Field label="Age" value={age} onChangeText={setAge} keyboardType="number-pad" maxLength={3} />
        <Choice
          label="Gender"
          value={gender}
          onChange={setGender}
          options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }, { value: 'other', label: 'Other' }]}
        />
        <Choice
          label="I am a"
          value={occupation}
          onChange={setOccupation}
          options={[{ value: 'student', label: 'Student' }, { value: 'professional', label: 'Working professional' }]}
        />
        <Field
          label={occupation === 'student' ? 'College' : 'Company'}
          value={orgName}
          onChangeText={setOrgName}
          placeholder={occupation === 'student' ? 'e.g. COEP' : 'e.g. Infosys'}
        />
        <Field label="Short bio" value={bio} onChangeText={setBio} multiline maxLength={500} placeholder="What are you like to live with?" />
      </Card>

      <Card>
        <H2>What you're looking for</H2>
        <Choice
          value={mode}
          onChange={setMode}
          options={[
            { value: 'has_room', label: 'I have a room, need a flatmate' },
            { value: 'needs_room', label: 'I need a room' },
          ]}
        />
        <Field label="City" value={city} onChangeText={setCity} placeholder="e.g. Pune" />
        <Field label="Preferred areas" hint="Separate with commas" value={areas} onChangeText={setAreas} placeholder="Hinjewadi, Baner, Wakad" />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Field label="Budget min (₹)" value={budgetMin} onChangeText={setBudgetMin} keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Budget max (₹)" value={budgetMax} onChangeText={setBudgetMax} keyboardType="number-pad" />
          </View>
        </View>
        <Field label="Move-in date" hint="YYYY-MM-DD" value={moveIn} onChangeText={setMoveIn} placeholder="2027-01-01" />
        <Choice
          label="Flatmate gender preference"
          value={genderPref}
          onChange={setGenderPref}
          options={[{ value: 'any', label: 'Any' }, { value: 'female', label: 'Female only' }, { value: 'male', label: 'Male only' }]}
        />
      </Card>

      <Card>
        <H2>Lifestyle</H2>
        <Muted>Tap ★ on up to 3 things that matter most to you. They count double in your match score.</Muted>
        {QUIZ.map((q) => (
          <View key={q.key} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.label}>{q.label}</Text>
              <Pressable onPress={() => togglePriority(q.key)} hitSlop={10} accessibilityLabel={`Mark ${q.label} as important`}>
                <Text style={{ fontSize: 20, color: priorities.includes(q.key) ? colors.warn : colors.border }}>★</Text>
              </Pressable>
            </View>
            <View style={styles.row}>
              {q.options.map((label, i) => (
                <Chip key={label} label={label} selected={quiz[q.key] === i} onPress={() => setQuiz({ ...quiz, [q.key]: i })} />
              ))}
            </View>
          </View>
        ))}
      </Card>

      <Button title={p.onboarded ? 'Save changes' : 'Finish and find flatmates'} onPress={save} loading={busy} />
    </View>
  );
}
