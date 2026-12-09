import { Redirect } from 'expo-router';

// Terugkeerpunt na Google-login. De echte verwerking gebeurt in AuthProvider;
// dit scherm stuurt alleen door, zodat Expo Router geen "bestaat niet"-fout toont.
export default function AuthCallback() {
  return <Redirect href="/" />;
}
