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
import PermissionsModal from '../../components/PermissionsModal';
import Sidebar from '../../components/Sidebar';
import * as Location from 'expo-location';
import { Camera } from 'expo-camera';

const { width } = Dimensions.get('window');
const isSmallScreen = width < 360;
const isMediumScreen = width >= 360 && width < 768;
const isLargeScreen = width >= 768;

export default function EmployeeDashboard() {
  const { profiles, signOut } = useAuth();
  const router = useRouter();
  const [showPermissionsModal, setShowPermissionsModal] = useState(false);
  const [permissionsGranted, setPermissionsGranted] = useState(false);
  const [sidebarVisible, setSidebarVisible] = useState(false);

  useEffect(() => {
    checkPermissions();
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
          'Some permissions were denied. You may need to enable them in your device settings to use all features.'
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

  const handleSignOut = async () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        onPress: async () => {
          try {
            await AsyncStorage.removeItem('permissions_accepted');
            const { error } = await signOut();

            if (error) {
              console.error('Sign out error:', error);
              Alert.alert('Error', error.message);
            } else {
              router.replace('/(auth)/login');
            }
          } catch (err) {
            console.error('Sign out error:', err);
            Alert.alert('Error', 'Failed to sign out');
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
            Welcome, {profiles?.full_name || 'Employee'}
          </Text>
          <Text style={styles.role}>Employee Dashboard</Text>
        </View>

        <TouchableOpacity onPress={handleSignOut} style={styles.signOutButton}>
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Profile Card */}
        <View style={styles.profilesCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {profiles?.full_name?.charAt(0).toUpperCase() || 'E'}
            </Text>
          </View>
          <View style={styles.profilesInfo}>
            <Text style={styles.profilesName} numberOfLines={1}>
              {profiles?.full_name}
            </Text>
            <Text style={styles.profilesEmail} numberOfLines={1}>
              {profiles?.email}
            </Text>
            <View style={styles.roleBadge}>
              <Text style={styles.roleBadgeText}>Employee</Text>
            </View>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>My Workspace</Text>

          <TouchableOpacity style={styles.actionCard} activeOpacity={0.7}>
            <View style={styles.iconContainer}>
              <Text style={styles.icon}>📋</Text>
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>My Tasks</Text>
              <Text style={styles.actionSubtitle}>View and manage your tasks</Text>
            </View>
            <Text style={styles.arrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionCard} activeOpacity={0.7}>
            <View style={styles.iconContainer}>
              <Text style={styles.icon}>📅</Text>
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>Schedule</Text>
              <Text style={styles.actionSubtitle}>Check your work schedule</Text>
            </View>
            <Text style={styles.arrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionCard} activeOpacity={0.7}>
            <View style={styles.iconContainer}>
              <Text style={styles.icon}>⏰</Text>
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>Time Tracker</Text>
              <Text style={styles.actionSubtitle}>Log your working hours</Text>
            </View>
            <Text style={styles.arrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionCard} activeOpacity={0.7}>
            <View style={styles.iconContainer}>
              <Text style={styles.icon}>📊</Text>
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>Reports</Text>
              <Text style={styles.actionSubtitle}>View your performance reports</Text>
            </View>
            <Text style={styles.arrow}>›</Text>
          </TouchableOpacity>
        </View>

        {/* Recent Activity */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Activity</Text>
          <View style={styles.activityCard}>
            <Text style={styles.activityText}>No recent activity</Text>
          </View>
        </View>

        {/* Announcements */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Announcements</Text>
          <View style={styles.announcementCard}>
            <Text style={styles.announcementTitle}>Welcome to the platform!</Text>
            <Text style={styles.announcementText}>
              Start by exploring your tasks and schedule.
            </Text>
            <Text style={styles.announcementDate}>Today</Text>
          </View>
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
        userRole="employee"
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
  profileCard: {
    backgroundColor: '#fff',
    padding: isSmallScreen ? 15 : 20,
    borderRadius: isSmallScreen ? 12 : 15,
    marginBottom: isSmallScreen ? 20 : 25,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#eee',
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
  avatar: {
    width: isSmallScreen ? 60 : 70,
    height: isSmallScreen ? 60 : 70,
    borderRadius: isSmallScreen ? 30 : 35,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: isSmallScreen ? 12 : 15,
  },
  avatarText: {
    fontSize: isSmallScreen ? 24 : 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: isSmallScreen ? 16 : 18,
    fontWeight: 'bold',
    color: '#333',
  },
  profileEmail: {
    fontSize: isSmallScreen ? 12 : 14,
    color: '#666',
    marginTop: 3,
  },
  roleBadge: {
    backgroundColor: '#34C759',
    paddingHorizontal: isSmallScreen ? 10 : 12,
    paddingVertical: isSmallScreen ? 3 : 4,
    borderRadius: isSmallScreen ? 10 : 12,
    alignSelf: 'flex-start',
    marginTop: isSmallScreen ? 6 : 8,
  },
  roleBadgeText: {
    color: '#fff',
    fontSize: isSmallScreen ? 10 : 12,
    fontWeight: '600',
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
    borderRadius: isSmallScreen ? 10 : 12,
    marginBottom: isSmallScreen ? 8 : 10,
    flexDirection: 'row',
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
  iconContainer: {
    width: isSmallScreen ? 40 : 45,
    height: isSmallScreen ? 40 : 45,
    borderRadius: isSmallScreen ? 10 : 12,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: isSmallScreen ? 10 : 12,
  },
  icon: {
    fontSize: isSmallScreen ? 20 : 22,
  },
  actionContent: {
    flex: 1,
  },
  actionTitle: {
    fontSize: isSmallScreen ? 14 : 16,
    fontWeight: '600',
    color: '#333',
  },
  actionSubtitle: {
    fontSize: isSmallScreen ? 11 : 13,
    color: '#666',
    marginTop: 2,
    lineHeight: isSmallScreen ? 16 : 18,
  },
  arrow: {
    fontSize: isSmallScreen ? 20 : 24,
    color: '#ccc',
  },
  activityCard: {
    backgroundColor: '#fff',
    padding: isSmallScreen ? 18 : 20,
    borderRadius: isSmallScreen ? 10 : 12,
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
  activityText: {
    color: '#999',
    fontSize: isSmallScreen ? 13 : 14,
  },
  announcementCard: {
    backgroundColor: '#fff',
    padding: isSmallScreen ? 12 : 15,
    borderRadius: isSmallScreen ? 10 : 12,
    borderWidth: 1,
    borderColor: '#eee',
    borderLeftWidth: isSmallScreen ? 3 : 4,
    borderLeftColor: '#007AFF',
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
  announcementTitle: {
    fontSize: isSmallScreen ? 14 : 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: isSmallScreen ? 4 : 5,
  },
  announcementText: {
    fontSize: isSmallScreen ? 12 : 14,
    color: '#666',
    marginBottom: isSmallScreen ? 6 : 8,
    lineHeight: isSmallScreen ? 18 : 20,
  },
  announcementDate: {
    fontSize: isSmallScreen ? 11 : 12,
    color: '#999',
  },
});