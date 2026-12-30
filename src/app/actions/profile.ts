'use server';

import { revalidatePath } from 'next/cache';
import { currentUser } from '@clerk/nextjs/server';
import { db, one, rows } from '@/lib/db';
import { me, Problem, run } from '@/lib/action';
import { formatIndianPhone } from '@/lib/profile/phone';
import { SKILL_LEVELS } from '@/lib/profile/levels';
import { START_DEVIATION, START_RATING } from '@/lib/rating/engine';

export interface ProfileForm {
  name: string;
  username: string;
  gender?: string;
  level: string;
  bio?: string;
  phone: string;
  showPhone: boolean;
}

function check(form: ProfileForm) {
  const name = String(form.name ?? '').trim().replace(/\s+/g, ' ');
  const username = String(form.username ?? '').trim().toLowerCase();
  const bio = String(form.bio ?? '').trim();
  if (!name || name.length > 60) throw new Problem('Enter your name, up to 60 characters.');
  if (!/^[a-z0-9_]{3,20}$/.test(username)) throw new Problem('Usernames are 3 to 20 letters, numbers or underscores.');
  if (!SKILL_LEVELS.some((l) => l.key === form.level)) throw new Problem('Choose how you play.');
  if (bio.length > 160) throw new Problem('Keep “About you” under 160 characters.');
  let phone: string | null;
  try {
    phone = formatIndianPhone(String(form.phone ?? ''));
  } catch (error) {
    throw new Problem((error as Error).message);
  }
  return { fields: { name, username, bio, level: form.level }, contact: { phone, show_phone: !!phone && !!form.showPhone } };
}

const nameTaken = (error: { code?: string; message: string } | null) => {
  if (!error) return;
  if (error.code === '23505' && error.message.includes('username')) throw new Problem('That username is taken. Try another.');
  throw new Error(error.message);
};

export async function createProfile(form: ProfileForm) {
  return run(async () => {
    const user = await currentUser();
    if (!user) throw new Problem('Sign in to do that.');
    if (form.gender !== 'boys' && form.gender !== 'girls') throw new Problem('Choose which draws you enter.');
    const { fields, contact } = check(form);
    if (await one(db().from('profiles').select('id').eq('clerk_id', user.id).maybeSingle())) return;

    // The owner is recognised by a verified email address, never by what they type.
    const owner = process.env.OWNER_EMAIL?.trim().toLowerCase();
    const isOwner = !!owner && user.emailAddresses.some((e) => e.verification?.status === 'verified' && e.emailAddress.toLowerCase() === owner);
    const { data, error } = await db().from('profiles').insert({
      ...fields, gender: form.gender, clerk_id: user.id, is_admin: isOwner,
      rating: START_RATING, peak_rating: START_RATING, rating_deviation: START_DEVIATION,
    }).select('id').single();
    nameTaken(error);
    await rows(db().from('player_contacts').upsert({ player_id: data!.id, ...contact }));
    revalidatePath('/', 'layout');
  });
}

export async function updateProfile(form: ProfileForm) {
  return run(async () => {
    const player = await me();
    const { fields, contact } = check(form);
    const { error } = await db().from('profiles').update(fields).eq('id', player.id);
    nameTaken(error);
    await rows(db().from('player_contacts').upsert({ player_id: player.id, ...contact }));
    revalidatePath('/', 'layout');
  });
}

const TYPES: { type: string; ext: string; test: (b: Uint8Array) => boolean }[] = [
  { type: 'image/webp', ext: 'webp', test: (b) => String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP' },
  { type: 'image/jpeg', ext: 'jpg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { type: 'image/png', ext: 'png', test: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
];

const storedPath = (url: string | null) => url?.split('/avatars/')[1]?.split('?')[0];

export async function uploadPhoto(data: FormData) {
  return run(async () => {
    const player = await me();
    const file = data.get('photo');
    if (!(file instanceof File) || !file.size) throw new Problem('Choose a photo.');
    if (file.size > 1_000_000) throw new Problem('That photo is too large. Try a smaller one.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    // Judge the file by its contents, not by the name or type the browser sent.
    const kind = TYPES.find((t) => t.test(bytes));
    if (!kind) throw new Problem('Use a JPG, PNG or WebP photo.');
    const path = `${player.id}/${crypto.randomUUID()}.${kind.ext}`;
    const bucket = db().storage.from('avatars');
    const { error } = await bucket.upload(path, bytes, { contentType: kind.type, cacheControl: '31536000' });
    if (error) throw error;
    const url = bucket.getPublicUrl(path).data.publicUrl;
    await rows(db().from('profiles').update({ avatar_url: url }).eq('id', player.id));
    const old = storedPath(player.avatar_url);
    if (old) await bucket.remove([old]);
    revalidatePath('/', 'layout');
    return { url };
  });
}

export async function removePhoto() {
  return run(async () => {
    const player = await me();
    await rows(db().from('profiles').update({ avatar_url: null }).eq('id', player.id));
    const old = storedPath(player.avatar_url);
    if (old) await db().storage.from('avatars').remove([old]);
    revalidatePath('/', 'layout');
  });
}
