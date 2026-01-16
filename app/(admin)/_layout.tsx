import { Slot, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useAuth } from '../../context/AuthContext';

// Inline helper function - no external file needed
const normalizeRole = (role: string | undefined): string => {
  if (!role) return 'employee';
  const normalized = role.toLowerCase().trim();
  if (normalized === 'employees' || normalized === 'employee') return 'employee';
  if (normalized === 'admin' || normalized === 'admins') return 'admin';
  return 'employee';
};

export default function AdminLayout() {
  const { profiles, loading } = useAuth() as { profiles?: any; loading: boolean };
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    if (!profiles) {
      router.replace('/(auth)/login');
      return;
    }

    const userRole = normalizeRole(profiles.role);

    // If user is not admin, redirect to employee dashboard
    if (userRole !== 'admin') {
      router.replace('/(employee)/dashboard');
    }
  }, [loading, profiles]);

  if (loading || !profiles) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3B82F6" />
      </View>
    );
  }

  return <Slot />;
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0F172A',
  },
});