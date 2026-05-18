import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { supabase } from '../lib/supabase';

export default function LoginScreen() {
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading]   = useState(false);
  const [mode, setMode]         = useState<'signin' | 'signup'>('signin');

  async function handleAuth() {
    if (!email || !password) {
      Alert.alert('Missing fields', 'Please enter your email and password.');
      return;
    }
    setLoading(true);
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) Alert.alert('Sign in failed', error.message);
        // on success, _layout.tsx onAuthStateChange fires and navigates to /
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) {
          Alert.alert('Sign up failed', error.message);
        } else if (data.session) {
          // email confirmation disabled — logged in immediately
        } else {
          Alert.alert('Confirm your email', 'Check your inbox and click the link, then sign in here.');
          setMode('signin');
        }
      }
    } catch (e) {
      console.error('Auth error:', e);
      Alert.alert('Error', 'Something went wrong. Check your connection.');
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

      <TextInput
        style={s.input}
        placeholder="Email"
        placeholderTextColor="#607D8B"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        autoCorrect={false}
      />
      <TextInput
        style={s.input}
        placeholder="Password"
        placeholderTextColor="#607D8B"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />

      <TouchableOpacity style={s.btn} onPress={handleAuth} disabled={loading} activeOpacity={0.85}>
        {loading
          ? <ActivityIndicator color="#fff" />
          : <Text style={s.btnText}>{mode === 'signin' ? 'Sign In' : 'Sign Up'}</Text>
        }
      </TouchableOpacity>

      <TouchableOpacity style={s.toggle} onPress={() => setMode(mode === 'signin' ? 'signup' : 'signin')}>
        <Text style={s.toggleText}>
          {mode === 'signin' ? "No account? Sign up" : "Have an account? Sign in"}
        </Text>
      </TouchableOpacity>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#1A2340',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  logo:     { fontSize: 56, marginBottom: 8 },
  title:    { fontSize: 28, fontWeight: '900', color: '#fff', marginBottom: 6 },
  subtitle: { fontSize: 14, color: '#90A4AE', marginBottom: 36 },
  input: {
    width: '100%',
    backgroundColor: '#1E2D47',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 18,
    fontSize: 15,
    color: '#fff',
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: '#263554',
  },
  btn: {
    width: '100%',
    backgroundColor: '#1A73E8',
    paddingVertical: 16,
    borderRadius: 32,
    alignItems: 'center',
    marginTop: 6,
    shadowColor: '#1A73E8',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  btnText:    { color: '#fff', fontSize: 16, fontWeight: '800' },
  toggle:     { marginTop: 24 },
  toggleText: { color: '#45B7D1', fontSize: 14 },
});
