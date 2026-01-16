import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Dimensions,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import PermissionsModal from '../../components/PermissionsModal';
import Sidebar from '../../components/Sidebar';
import * as Location from 'expo-location';
import { Camera } from 'expo-camera';

const { width } = Dimensions.get('window');
const isSmallScreen = width < 360;
const isMediumScreen = width >= 360 && width < 768;
const isLargeScreen = width >= 768;

export default function AdminDashboard() {
  const { profiles, signOut } = useAuth();
  const router = useRouter();
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState({ totalUsers: 0, employees: 0, admins: 0 });
  const [showPermissionsModal, setShowPermissionsModal] = useState(false);
  const [permissionsGranted, setPermissionsGranted] = useState(false);
  const [sidebarVisible, setSidebarVisible] = useState(false);

  useEffect(() => {
    fetchUsers();
    checkPermissions();

    // Set up real-time subscription for profiles
    const profilesSubscription = supabase
      .channel('profiles_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'profiles',
        },
        (payload) => {
          console.log('Profile change detected:', payload);
          fetchUsers();
        }
      )
      .subscribe();

    // Cleanup subscriptions on unmount
    return () => {
      profilesSubscription.unsubscribe();
    };
  }, []);

  const checkPermissions = async () => {
    try {
      console.log('Checking permissions...');
      const hasAccepted = await AsyncStorage.getItem('permissions_accepted');
      console.log('Has accepted:', hasAccepted);

      if (hasAccepted === 'true') {
        console.log('Permissions already accepted');
        setPermissionsGranted(true);
        return;
      }

      console.log('Showing permissions modal');
      setShowPermissionsModal(true);
    } catch (error) {
      console.log('Error checking permissions:', error);
      setShowPermissionsModal(true);
    }
  };

  const handleAcceptPermissions = async () => {
    try {
      const { status: locationStatus } = await Location.requestForegroundPermissionsAsync();
      const { status: cameraStatus } = await Camera.requestCameraPermissionsAsync();

      if (locationStatus === 'granted' && cameraStatus === 'granted') {
        setPermissionsGranted(true);
        setShowPermissionsModal(false);
        await AsyncStorage.setItem('permissions_accepted', 'true');
        Alert.alert('Success', 'Permissions granted! You can now use all app features.');
      } else {
        Alert.alert(
          'Permissions Denied',
          'Some permissions were denied. You may need to enable them in your device settings.'
        );
        setShowPermissionsModal(false);
        await AsyncStorage.setItem('permissions_accepted', 'true');
      }
    } catch (error) {
      console.error('Error requesting permissions:', error);
      Alert.alert('Error', 'Failed to request permissions. Please try again.');
    }
  };

  const handleDeclinePermissions = () => {
    Alert.alert(
      'Permissions Required',
      'Location and Camera permissions are required to use this app. You will be logged out.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            setShowPermissionsModal(false);
            await signOut();
            router.replace('/(auth)/login');
          },
        },
      ]
    );
  };

  const fetchUsers = async () => {
    try {
      console.log('🔍 Fetching users from profiles table...');

      // Fetch all users from profiles table
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (profilesError) {
        console.error('❌ Error fetching profiles:', profilesError);
        Alert.alert('Database Error', `Failed to fetch users: ${profilesError.message}`);
        throw profilesError;
      }

      console.log('✅ Profiles data received:', profilesData);
      console.log('📊 Total profiles:', profilesData?.length || 0);

      const allUsers = profilesData || [];

      // Log role distribution
      const roleCount = {};
      allUsers.forEach(user => {
        roleCount[user.role] = (roleCount[user.role] || 0) + 1;
      });
      console.log('📋 Role distribution:', roleCount);

      // Sort by created_at (most recent first)
      allUsers.sort((a, b) => {
        const dateA = new Date(a.created_at);
        const dateB = new Date(b.created_at);
        return dateB - dateA;
      });

      setUsers(allUsers);

      // Calculate stats
      const employeeCount = allUsers.filter(
        u => u.role === 'employees' || u.role === 'employee'
      ).length;

      const adminCount = allUsers.filter(
        u => u.role === 'admin'
      ).length;

      console.log('📈 Stats - Total:', allUsers.length, 'Employees:', employeeCount, 'Admins:', adminCount);

      setStats({
        totalUsers: allUsers.length,
        employees: employeeCount,
        admins: adminCount,
      });

      if (allUsers.length === 0) {
        console.warn('⚠️ No users found in profiles table');
        Alert.alert('No Users', 'No users found in the database. This might be an RLS policy issue.');
      }
    } catch (error) {
      console.error('💥 Error fetching users:', error);
      Alert.alert('Error', `Failed to fetch users: ${error.message}`);
    }
  };

  const handleSignOut = async () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        onPress: async () => {
          const { error } = await signOut();
          if (error) {
            Alert.alert('Error', error.message);
          } else {
            router.replace('/(auth)/login');
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      {/* Header with Hamburger Menu */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.menuButton}
          onPress={() => setSidebarVisible(true)}
          activeOpacity={0.7}
        >
          <View style={styles.menuIcon}>
            <View style={styles.menuLine} />
            <View style={styles.menuLine} />
            <View style={styles.menuLine} />
          </View>
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.greeting} numberOfLines={1}>
            Hello, {profiles?.full_name || 'Admin'}
          </Text>
          <Text style={styles.role}>Admin Dashboard</Text>
        </View>

        <TouchableOpacity onPress={handleSignOut} style={styles.signOutButton}>
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Stats Cards */}
        <View style={styles.statsContainer}>
          <View style={[styles.statCard, { backgroundColor: '#007AFF' }]}>
            <Text style={styles.statNumber}>{stats.totalUsers}</Text>
            <Text style={styles.statLabel}>Total Users</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: '#34C759' }]}>
            <Text style={styles.statNumber}>{stats.employees}</Text>
            <Text style={styles.statLabel}>Employees</Text>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <TouchableOpacity style={styles.actionCard} activeOpacity={0.7}>
            <Text style={styles.actionTitle}>📊 View Reports</Text>
            <Text style={styles.actionSubtitle}>Access system reports</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionCard} activeOpacity={0.7}>
            <Text style={styles.actionTitle}>👥 Manage Users</Text>
            <Text style={styles.actionSubtitle}>Add or remove users</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionCard} activeOpacity={0.7}>
            <Text style={styles.actionTitle}>⚙️ Settings</Text>
            <Text style={styles.actionSubtitle}>Configure system settings</Text>
          </TouchableOpacity>
        </View>

        {/* Recent Users */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Users</Text>
          {users.slice(0, 5).map((user) => (
            <View key={user.id} style={styles.userCard}>
              <View style={styles.userInfo}>
                <Text style={styles.userName} numberOfLines={1}>
                  {user.full_name || 'No name'}
                </Text>
                <Text style={styles.userEmail} numberOfLines={1}>
                  {user.email}
                </Text>
              </View>
              <View style={[
                styles.roleBadge,
                {
                  backgroundColor:
                    user.role === 'admin' ? '#9333ea' :
                    user.role === 'manager' ? '#f59e0b' :
                    '#34C759'
                }
              ]}>
                <Text style={styles.roleBadgeText}>
                  {user.role === 'employees' ? 'employee' : user.role}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Permissions Modal */}
      <PermissionsModal
        visible={showPermissionsModal}
        onAccept={handleAcceptPermissions}
        onDecline={handleDeclinePermissions}
      />

      {/* Sidebar */}
      <Sidebar
        visible={sidebarVisible}
        onClose={() => setSidebarVisible(false)}
        userRole="admin"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#fff',
    padding: isSmallScreen ? 15 : 20,
    paddingTop: Platform.OS === 'ios' ? (isSmallScreen ? 45 : 50) : (isSmallScreen ? 40 : 50),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  menuButton: {
    padding: isSmallScreen ? 6 : 8,
  },
  menuIcon: {
    width: isSmallScreen ? 22 : 24,
    height: isSmallScreen ? 16 : 18,
    justifyContent: 'space-between',
  },
  menuLine: {
    width: '100%',
    height: isSmallScreen ? 2.5 : 3,
    backgroundColor: '#333',
    borderRadius: 2,
  },
  headerCenter: {
    flex: 1,
    marginLeft: isSmallScreen ? 10 : 15,
    marginRight: isSmallScreen ? 5 : 10,
  },
  greeting: {
    fontSize: isSmallScreen ? 16 : isMediumScreen ? 18 : 20,
    fontWeight: 'bold',
    color: '#333',
  },
  role: {
    fontSize: isSmallScreen ? 11 : 13,
    color: '#666',
    marginTop: 2,
  },
  signOutButton: {
    backgroundColor: '#FF3B30',
    paddingHorizontal: isSmallScreen ? 12 : 15,
    paddingVertical: isSmallScreen ? 7 : 8,
    borderRadius: isSmallScreen ? 6 : 8,
  },
  signOutText: {
    color: '#fff',
    fontSize: isSmallScreen ? 11 : 13,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    padding: isSmallScreen ? 12 : isMediumScreen ? 16 : 20,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: isSmallScreen ? 15 : 25,
    gap: isSmallScreen ? 10 : 15,
  },
  statCard: {
    flex: 1,
    padding: isSmallScreen ? 18 : isMediumScreen ? 22 : 25,
    borderRadius: isSmallScreen ? 10 : 12,
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  statNumber: {
    fontSize: isSmallScreen ? 28 : isMediumScreen ? 32 : 36,
    fontWeight: 'bold',
    color: '#fff',
  },
  statLabel: {
    fontSize: isSmallScreen ? 11 : 13,
    color: '#fff',
    marginTop: isSmallScreen ? 4 : 5,
  },
  section: {
    marginBottom: isSmallScreen ? 20 : 25,
  },
  sectionTitle: {
    fontSize: isSmallScreen ? 16 : 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: isSmallScreen ? 12 : 15,
  },
  actionCard: {
    backgroundColor: '#fff',
    padding: isSmallScreen ? 12 : 15,
    borderRadius: isSmallScreen ? 8 : 10,
    marginBottom: isSmallScreen ? 8 : 10,
    borderWidth: 1,
    borderColor: '#eee',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  actionTitle: {
    fontSize: isSmallScreen ? 14 : 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: isSmallScreen ? 4 : 5,
  },
  actionSubtitle: {
    fontSize: isSmallScreen ? 12 : 14,
    color: '#666',
    lineHeight: isSmallScreen ? 16 : 18,
  },
  userCard: {
    backgroundColor: '#fff',
    padding: isSmallScreen ? 12 : 15,
    borderRadius: isSmallScreen ? 8 : 10,
    marginBottom: isSmallScreen ? 8 : 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#eee',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  userInfo: {
    flex: 1,
    marginRight: 10,
  },
  userName: {
    fontSize: isSmallScreen ? 14 : 16,
    fontWeight: '600',
    color: '#333',
  },
  userEmail: {
    fontSize: isSmallScreen ? 12 : 14,
    color: '#666',
    marginTop: 2,
  },
  roleBadge: {
    paddingHorizontal: isSmallScreen ? 10 : 12,
    paddingVertical: isSmallScreen ? 5 : 6,
    borderRadius: isSmallScreen ? 12 : 15,
  },
  roleBadgeText: {
    color: '#fff',
    fontSize: isSmallScreen ? 10 : 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
});