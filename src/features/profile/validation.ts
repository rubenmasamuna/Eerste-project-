// Controles voor het profielformulier. Alle foutmeldingen zijn in het Nederlands.

export const MIN_AGE = 16;

/** Gebruikersnaam: 3 tot 20 tekens, alleen letters, cijfers en underscore. */
export function validateUsername(value: string): string | null {
  const v = value.trim();
  if (v.length < 3 || v.length > 20) return 'Kies een gebruikersnaam van 3 tot 20 tekens.';
  if (!/^[A-Za-z0-9_]+$/.test(v)) return 'Gebruik alleen letters, cijfers en een underscore (_).';
  return null;
}

/** Zet getypte cijfers om naar DD-MM-JJJJ terwijl je typt. */
export function formatBirthDateInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  const d = digits.slice(0, 2);
  const m = digits.slice(2, 4);
  const y = digits.slice(4, 8);
  return [d, m, y].filter(Boolean).join('-');
}

/** Leest DD-MM-JJJJ en geeft een datum terug (of null als het geen echte datum is). */
export function parseBirthDate(value: string): { iso: string; date: Date } | null {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day);
  const isRealDate =
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  if (!isRealDate || year < 1900) return null;
  const iso = `${match[3]}-${match[2]}-${match[1]}`; // JJJJ-MM-DD, zoals de database het wil
  return { iso, date };
}

export function ageOn(birthDate: Date, today = new Date()): number {
  let age = today.getFullYear() - birthDate.getFullYear();
  const hadBirthday =
    today.getMonth() > birthDate.getMonth() ||
    (today.getMonth() === birthDate.getMonth() && today.getDate() >= birthDate.getDate());
  if (!hadBirthday) age -= 1;
  return age;
}

export type BirthDateCheck =
  | { ok: true; iso: string }
  | { ok: false; tooYoung: boolean; message: string };

export function checkBirthDate(value: string): BirthDateCheck {
  const parsed = parseBirthDate(value);
  if (!parsed) {
    return { ok: false, tooYoung: false, message: 'Vul een echte geboortedatum in als DD-MM-JJJJ.' };
  }
  if (parsed.date > new Date()) {
    return { ok: false, tooYoung: false, message: 'Je geboortedatum ligt in de toekomst.' };
  }
  if (ageOn(parsed.date) < MIN_AGE) {
    return {
      ok: false,
      tooYoung: true,
      message: `Je moet minimaal ${MIN_AGE} jaar zijn om Apex Society te gebruiken.`,
    };
  }
  return { ok: true, iso: parsed.iso };
}

/** Gewicht in kg, mag leeg zijn. Komma of punt als decimaalteken. */
export function parseWeight(
  value: string,
): { ok: true; kg: number | null } | { ok: false; message: string } {
  const v = value.trim().replace(',', '.');
  if (v === '') return { ok: true, kg: null };
  const kg = Number(v);
  if (!Number.isFinite(kg) || kg < 30 || kg > 300) {
    return { ok: false, message: 'Vul een gewicht in tussen 30 en 300 kg.' };
  }
  return { ok: true, kg: Math.round(kg * 10) / 10 };
}
