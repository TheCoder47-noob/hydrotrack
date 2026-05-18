import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { supabase } from '../lib/supabase';

export default function LoginScreen() {
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading]   = useState(false);
  const [mode, setMode]         = useState<'signin' | 'signup'>('signin');
  const [error, setError]       = useState('');
  const [info, setInfo]         = useState('');

  async function handleAuth() {
    setError('');
    setInfo('');
    if (!email.trim() || !password) { setError('Please enter your email and password.'); return; }
    if (password.length < 6)        { setError('Password must be at least 6 characters.'); return; }

    setLoading(true);
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) setError(error.message);
        // on success _layout onAuthStateChange fires → navigates to /
      } else {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
        if (error) {
          setError(error.message);
        } else if (data.session) {
          // email confirmation is off — signed in immediately, layout will redirect
        } else {
          setInfo('Check your inbox for a confirmation link, then sign in.');
          setMode('signin');
        }
      }
    } catch (e: any) {
      setError(e?.message ?? 'Something went wrong. Check your connection.');
    }
    setLoading(false);
  }

  return (
    <KeyboardAvoidingView
      style={s.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Text style={s.logo}>💧</Text>
      <Text style={s.title}>HydroTrack</Text>
      <Text style={s.subtitle}>
        {mode === 'signin' ? 'Sign in to your account' : 'Create a new account'}
      </Text>

      {!!error && <View style={s.errorBox}><Text style={s.errorText}>{error}</Text></View>}
      {!!info  && <View style={s.infoBox}><Text style={s.infoText}>{info}</Text></View>}

      <TextInput
        style={s.input}
        placeholder="Email"
        placeholderTextColor="#607D8B"
        value={email}
        onChangeText={v => { setEmail(v); setError(''); }}
        autoCapitalize="none"
        keyboardType="email-address"
        autoCorrect={false}
      />
      <TextInput
        style={s.input}
        placeholder="Password (min 6 chars)"
        placeholderTextColor="#607D8B"
        value={password}
        onChangeText={v => { setPassword(v); setError(''); }}
        secureTextEntry
      />

      <TouchableOpacity style={s.btn} onPress={handleAuth} disabled={loading} activeOpacity={0.85}>
        {loading
          ? <ActivityIndicator color="#fff" />
          : <Text style={s.btnText}>{mode === 'signin' ? 'Sign In' : 'Sign Up'}</Text>
        }
      </TouchableOpacity>

      <TouchableOpacity style={s.toggle} onPress={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(''); setInfo(''); }}>
        <Text style={s.toggleText}>
          {mode === 'signin' ? "No account? Sign up" : "Have an account? Sign in"}
        </Text>
      </TouchableOpacity>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#1A2340', alignItems: 'center', justifyContent: 'center', padding: 28 },
  logo:     { fontSize: 56, marginBottom: 8 },
  title:    { fontSize: 28, fontWeight: '900', color: '#fff', marginBottom: 6 },
  subtitle: { fontSize: 14, color: '#90A4AE', marginBottom: 20 },
  errorBox: { width: '100%', backgroundColor: '#3D1515', borderRadius: 12, padding: 12, marginBottom: 14, borderWidth: 1, borderColor: '#FF5252' },
  errorText: { color: '#FF6B6B', fontSize: 13, fontWeight: '500', textAlign: 'center' },
  infoBox:  { width: '100%', backgroundColor: '#0D2B3E', borderRadius: 12, padding: 12, marginBottom: 14, borderWidth: 1, borderColor: '#45B7D1' },
  infoText: { color: '#45B7D1', fontSize: 13, fontWeight: '500', textAlign: 'center' },
  input: {
    width: '100%', backgroundColor: '#1E2D47', borderRadius: 14,
    paddingVertical: 14, paddingHorizontal: 18, fontSize: 15, color: '#fff',
    marginBottom: 14, borderWidth: 1.5, borderColor: '#263554',
  },
  btn: {
    width: '100%', backgroundColor: '#1A73E8', paddingVertical: 16,
    borderRadius: 32, alignItems: 'center', marginTop: 6,
    shadowColor: '#1A73E8', shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4, shadowRadius: 12, elevation: 8,
  },
  btnText:    { color: '#fff', fontSize: 16, fontWeight: '800' },
  toggle:     { marginTop: 24 },
  toggleText: { color: '#45B7D1', fontSize: 14 },
});
