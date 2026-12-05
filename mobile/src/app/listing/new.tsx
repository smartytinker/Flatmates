import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Image, Pressable, ScrollView, Text, View } from 'react-native';

import { Button, Chip, Choice, Field, Muted, Screen, colors, styles } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { isIsoDate, toInt } from '@/lib/format';
import { supabase, uploadPhoto } from '@/lib/supabase';
import type { GenderPref } from '@/lib/types';

const AMENITIES = ['WiFi', 'AC', 'Washing machine', 'Fridge', 'Geyser', 'Parking', 'Lift', 'Power backup', 'Cook', 'Maid', 'Gym', 'Security'];
const MAX_PHOTOS = 6;

export default function NewListing() {
  const { profile } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState(profile?.city ?? '');
  const [area, setArea] = useState('');
  const [rent, setRent] = useState('');
  const [deposit, setDeposit] = useState('');
  const [bhk, setBhk] = useState<number | null>(2);
  const [roomType, setRoomType] = useState<'private' | 'shared'>('private');
  const [furnishing, setFurnishing] = useState<'unfurnished' | 'semi' | 'full'>('semi');
  const [availableFrom, setAvailableFrom] = useState('');
  const [genderPref, setGenderPref] = useState<GenderPref>('any');
  const [amenities, setAmenities] = useState<string[]>([]);
  const [photos, setPhotos] = useState<{ uri: string; mime: string }[]>([]);
  const [busy, setBusy] = useState(false);

  const addPhotos = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - photos.length,
      quality: 0.6,
    });
    if (res.canceled) return;
    setPhotos([...photos, ...res.assets.map((a) => ({ uri: a.uri, mime: a.mimeType ?? 'image/jpeg' }))].slice(0, MAX_PHOTOS));
  };

  const submit = async () => {
    const rentNum = toInt(rent);
    if (title.trim().length < 5) return Alert.alert('Title', 'Give your room a title of at least 5 characters.');
    if (!city.trim() || !area.trim()) return Alert.alert('Location', 'Enter the city and area.');
    if (!rentNum) return Alert.alert('Rent', 'Enter the monthly rent.');
    if (availableFrom && !isIsoDate(availableFrom)) return Alert.alert('Available from', 'Use the format YYYY-MM-DD.');
    if (!profile) return;

    setBusy(true);
    try {
      const urls: string[] = [];
      for (const p of photos) urls.push(await uploadPhoto(profile.id, p.uri, p.mime));
      const { data, error } = await supabase
        .from('listings')
        .insert({
          owner_id: profile.id,
          title: title.trim(),
          description: description.trim() || null,
          city: city.trim(),
          area: area.trim(),
          rent: rentNum,
          deposit: toInt(deposit),
          bhk,
          room_type: roomType,
          furnishing,
          available_from: availableFrom || null,
          gender_pref: genderPref,
          amenities,
          photos: urls,
        })
        .select('id')
        .single();
      if (error) throw error;
      router.replace({ pathname: '/listing/[id]', params: { id: data.id } });
    } catch (e) {
      Alert.alert('Could not post room', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Muted>Real photos and honest details get more replies. Listings that look like broker ads get removed.</Muted>

      <View style={{ gap: 6 }}>
        <Text style={styles.label}>Photos ({photos.length}/{MAX_PHOTOS})</Text>
        <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
          {photos.map((p, i) => (
            <Pressable key={p.uri} onLongPress={() => setPhotos(photos.filter((_, j) => j !== i))}>
              <Image source={{ uri: p.uri }} style={{ width: 96, height: 96, borderRadius: 10 }} />
            </Pressable>
          ))}
          {photos.length < MAX_PHOTOS ? (
            <Pressable
              onPress={addPhotos}
              style={{ width: 96, height: 96, borderRadius: 10, borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ color: colors.primary, fontSize: 28 }}>+</Text>
            </Pressable>
          ) : null}
        </ScrollView>
        {photos.length ? <Muted>Long-press a photo to remove it.</Muted> : null}
      </View>

      <Field label="Title" value={title} onChangeText={setTitle} maxLength={100} placeholder="Sunny private room near Hinjewadi Phase 1" />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Field label="City" value={city} onChangeText={setCity} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Area" value={area} onChangeText={setArea} placeholder="e.g. Baner" />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Field label="Rent / month (₹)" value={rent} onChangeText={setRent} keyboardType="number-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Deposit (₹)" value={deposit} onChangeText={setDeposit} keyboardType="number-pad" />
        </View>
      </View>
      <Choice label="Flat size" value={bhk} onChange={setBhk} options={[1, 2, 3, 4].map((n) => ({ value: n, label: `${n}BHK` }))} />
      <Choice
        label="Room"
        value={roomType}
        onChange={setRoomType}
        options={[{ value: 'private', label: 'Private room' }, { value: 'shared', label: 'Shared room' }]}
      />
      <Choice
        label="Furnishing"
        value={furnishing}
        onChange={setFurnishing}
        options={[{ value: 'unfurnished', label: 'Unfurnished' }, { value: 'semi', label: 'Semi' }, { value: 'full', label: 'Fully furnished' }]}
      />
      <Field label="Available from" hint="YYYY-MM-DD" value={availableFrom} onChangeText={setAvailableFrom} placeholder="2027-01-01" />
      <Choice
        label="Open to"
        value={genderPref}
        onChange={setGenderPref}
        options={[{ value: 'any', label: 'Anyone' }, { value: 'female', label: 'Female only' }, { value: 'male', label: 'Male only' }]}
      />
      <View style={{ gap: 6 }}>
        <Text style={styles.label}>Amenities</Text>
        <View style={styles.row}>
          {AMENITIES.map((a) => (
            <Chip
              key={a}
              label={a}
              selected={amenities.includes(a)}
              onPress={() => setAmenities(amenities.includes(a) ? amenities.filter((x) => x !== a) : [...amenities, a])}
            />
          ))}
        </View>
      </View>
      <Field
        label="Description"
        value={description}
        onChangeText={setDescription}
        multiline
        maxLength={2000}
        placeholder="Who lives there now, house rules, commute, what's included in rent…"
      />
      <Button title="Post room" onPress={submit} loading={busy} />
    </Screen>
  );
}
