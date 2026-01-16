import { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter, useSegments, useRootNavigationState } from 'expo-router';
import { useAuth } from '../context/AuthContext';

export default function Index() {
  const { user, profiles, loading } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const navigationState = useRootNavigationState();

  useEffect(() => {
    if (loading || !navigationState?.key) return;

    const inAuth = segments[0] === '(auth)';

    if (!user && !inAuth) {
      // Redirect to login if not authenticated
      router.replace('/(auth)/login');
    } else if (user && profiles && inAuth) {
      // Redirect authenticated users away from auth screens
      if (profiles.role === 'admin') {
        router.replace('/(admin)');
      } else if (profiles.role === 'employee' || profiles.role === 'employees') {
        router.replace('/(employee)');
      }
    } else if (user && profiles && !inAuth) {
      // Already logged in, ensure on correct dashboard
      const currentSection = segments[0];
      const shouldBeAdmin = profiles.role === 'admin';
      const isOnAdminSection = currentSection === '(admin)';

      if (shouldBeAdmin && !isOnAdminSection) {
        router.replace('/(admin)');
      } else if (!shouldBeAdmin && isOnAdminSection) {
        router.replace('/(employee)');
      }
    }
  }, [user, profiles, loading, segments, navigationState]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#007AFF" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
});