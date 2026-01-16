// EmployeeLocation.js - React Native with Supabase (FIXED)
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Dimensions,
  ActivityIndicator,
  Platform,
} from 'react-native';
import * as Location from 'expo-location';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';

const { width, height } = Dimensions.get('window');

export default function EmployeeLocation() {
  const { profiles } = useAuth(); // Get current user profilse
  const [employeeId, setEmployeeId] = useState(null);
  const [employee, setEmployee] = useState(null);
  const [sites, setSites] = useState([]);
  const [location, setLocation] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    initializeEmployee();
  }, [profiles]);

  useEffect(() => {
    if (!employeeId) return;

    loadEmployeeData();
    loadSites();
    loadAssignments();
    startLocationTracking();
  

    // Subscribe to real-time assignment updates
    const assignmentSubscription = supabase
      .channel('assignments')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'assignments',
        filter: `employee_id=eq.${employeeId}`
      }, handleAssignmentChange)
      .subscribe();

    return () => {
      supabase.removeChannel(assignmentSubscription);
    };
  }, [employeeId]);

  const initializeEmployee = async () => {
    try {
      if (!profiles?.id) {
        console.log('No profile found');
        setLoading(false);
        return;
      }

      // The profile.id IS the employee_id since it comes from the profiles table
      setEmployeeId(profiles.id);
      setLoading(false);
    } catch (error) {
      console.error('Error initializing employee:', error);
      Alert.alert('Error', 'Failed to load employee data');
      setLoading(false);
    }
  };

  const loadEmployeeData = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', employeeId)
        .single();

      if (error) throw error;

      setEmployee({
        id: data.id,
        name: data.full_name || data.email,
        email: data.email,
        position: data.role || 'Employee',
        status: data.status || 'available',
      });
    } catch (error) {
      console.error('Error loading employee:', error);
      Alert.alert('Error', 'Failed to load employee data');
    }
  };

  const loadSites = async () => {
    try {
      const { data, error } = await supabase
        .from('sites')
        .select('*')
        .order('name');

      if (error) throw error;
      setSites(data || []);
    } catch (error) {
      console.error('Error loading sites:', error);
    }
  };

  const loadAssignments = async () => {
    try {
      const { data, error } = await supabase
        .from('assignments')
        .select(`
          *,
          sites (*)
        `)
        .eq('employee_id', employeeId)
        .eq('status', 'active');

      if (error) throw error;
      setAssignments(data || []);
    } catch (error) {
      console.error('Error loading assignments:', error);
    }
  };

  const startLocationTracking = async () => {
    try {
      // Check if location services are enabled
      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) {
        Alert.alert(
          'Location Services Disabled',
          'Please enable location services in your device settings',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Location.enableNetworkProviderAsync() }
          ]
        );
        return;
      }

      // Request permissions
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permission Required',
          'This app needs location access to track your position for work assignments',
          [{ text: 'OK' }]
        );
        return;
      }

      // Get initial location with timeout
      try {
        const currentLocation = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
          timeout: 10000, // 10 second timeout
        });
        updateLocation(currentLocation);
      } catch (locationError) {
        console.warn('Could not get initial location:', locationError);
        // Try with last known location as fallback
        const lastKnown = await Location.getLastKnownPositionAsync({});
        if (lastKnown) {
          updateLocation(lastKnown);
        }
      }

      // Watch location changes
      Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 10000, // Update every 10 seconds
          distanceInterval: 10, // Or every 10 meters
        },
        (newLocation) => {
          updateLocation(newLocation);
        }
      ).catch(watchError => {
        console.error('Error watching location:', watchError);
        Alert.alert(
          'Location Tracking Error',
          'Unable to track location. Please check your location settings.'
        );
      });
    } catch (error) {
      console.error('Error starting location tracking:', error);
      Alert.alert(
        'Location Error',
        'Failed to start location tracking. Please ensure location services are enabled.'
      );
    }
  };

  const updateLocation = async (locationData) => {
    const { latitude, longitude } = locationData.coords;
    setLocation({ latitude, longitude });

    try {
      const { error } = await supabase
        .from('employee_locations')
        .upsert({
          employee_id: employeeId,
          latitude,
          longitude,
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;
    } catch (error) {
      console.error('Error updating location:', error);
    }
  };

  const handleAssignmentChange = (payload) => {
    console.log('Assignment changed:', payload);
    loadAssignments();

    if (payload.eventType === 'INSERT') {
      Alert.alert(
        'New Assignment',
        'You have been assigned to a new site!',
        [{ text: 'OK', onPress: () => {} }]
      );
    }
  };

  const acceptAssignment = async (assignmentId) => {
    try {
      const { error } = await supabase
        .from('assignments')
        .update({ accepted: true, accepted_at: new Date().toISOString() })
        .eq('id', assignmentId);

      if (error) throw error;

      Alert.alert('Success', 'Assignment accepted!');
      loadAssignments();
    } catch (error) {
      console.error('Error accepting assignment:', error);
      Alert.alert('Error', 'Failed to accept assignment');
    }
  };

  const completeAssignment = async (assignmentId) => {
    try {
      const { error } = await supabase
        .from('assignments')
        .update({
          status: 'completed',
          completed_at: new Date().toISOString()
        })
        .eq('id', assignmentId);

      if (error) throw error;

      Alert.alert('Success', 'Assignment completed!');
      loadAssignments();
    } catch (error) {
      console.error('Error completing assignment:', error);
      Alert.alert('Error', 'Failed to complete assignment');
    }
  };

  const updateStatus = async (newStatus) => {
    // Check if status column exists first
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ status: newStatus })
        .eq('id', employeeId);

      if (error) {
        // If column doesn't exist, just update local state
        if (error.code === 'PGRST204' || error.message.includes('status')) {
          console.log('Status column not found in profiles table');
          setEmployee({ ...employee, status: newStatus });
          Alert.alert('Note', 'Status updated locally. Add status column to profiles table to persist.');
          return;
        }
        throw error;
      }

      setEmployee({ ...employee, status: newStatus });
      Alert.alert('Success', `Status updated to ${newStatus}`);
    } catch (error) {
      console.error('Error updating status:', error);
      Alert.alert('Error', 'Failed to update status');
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  if (!employeeId || !employee) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <Text style={styles.errorText}>Unable to load employee data</Text>
        <Text style={styles.errorSubtext}>Please try logging in again</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{employee.name}</Text>
        <Text style={styles.headerSubtitle}>{employee.email}</Text>
        <View style={[
          styles.statusBadge,
          { backgroundColor: employee.status === 'available' ? '#10B981' : '#3B82F6' }
        ]}>
          <Text style={styles.statusText}>{employee.status?.toUpperCase()}</Text>
        </View>
      </View>

      {/* Location Info */}
      <View style={styles.locationCard}>
        <Text style={styles.cardTitle}>Current Location</Text>
        {location ? (
          <>
            <Text style={styles.locationText}>
              Lat: {location.latitude.toFixed(6)}
            </Text>
            <Text style={styles.locationText}>
              Lng: {location.longitude.toFixed(6)}
            </Text>
            <Text style={styles.locationSubtext}>
              Location updates every 10 seconds
            </Text>
          </>
        ) : (
          <Text style={styles.locationText}>Getting location...</Text>
        )}
      </View>

      {/* Active Assignments */}
      <ScrollView style={styles.scrollView}>
        <Text style={styles.sectionTitle}>Active Assignments</Text>
        {assignments.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No active assignments</Text>
            <Text style={styles.emptySubtext}>
              You'll be notified when assigned to a site
            </Text>
          </View>
        ) : (
          assignments.map((assignment) => (
            <View key={assignment.id} style={styles.assignmentCard}>
              <Text style={styles.assignmentTitle}>{assignment.sites.name}</Text>
              <Text style={styles.assignmentDetails}>
                {assignment.sites.address}
              </Text>
              <Text style={styles.assignmentTime}>
                Assigned: {new Date(assignment.created_at).toLocaleString()}
              </Text>

              <View style={styles.assignmentActions}>
                {!assignment.accepted && (
                  <TouchableOpacity
                    style={[styles.button, styles.acceptButton]}
                    onPress={() => acceptAssignment(assignment.id)}
                  >
                    <Text style={styles.buttonText}>Accept</Text>
                  </TouchableOpacity>
                )}
                {assignment.accepted && (
                  <TouchableOpacity
                    style={[styles.button, styles.completeButton]}
                    onPress={() => completeAssignment(assignment.id)}
                  >
                    <Text style={styles.buttonText}>Complete</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))
        )}

        {/* Available Sites */}
        <Text style={styles.sectionTitle}>Nearby Sites</Text>
        {sites.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No sites available</Text>
          </View>
        ) : (
          sites.map((site) => (
            <View key={site.id} style={styles.siteCard}>
              <View style={[styles.siteIndicator, { backgroundColor: site.color || '#3B82F6' }]} />
              <View style={styles.siteInfo}>
                <Text style={styles.siteName}>{site.name}</Text>
                <Text style={styles.siteAddress}>{site.address}</Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Status Toggle */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.button, styles.availableButton]}
          onPress={() => updateStatus('available')}
        >
          <Text style={styles.buttonText}>Set Available</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.button, styles.busyButton]}
          onPress={() => updateStatus('busy')}
        >
          <Text style={styles.buttonText}>Set Busy</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  centerContent: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#94A3B8',
  },
  errorText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#EF4444',
  },
  errorSubtext: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 8,
  },
  header: {
    backgroundColor: '#1E293B',
    padding: 20,
    paddingTop: Platform.OS === 'ios' ? 50 : 40,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 4,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginTop: 12,
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  locationCard: {
    backgroundColor: '#1E293B',
    margin: 16,
    padding: 16,
    borderRadius: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  locationText: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 4,
  },
  locationSubtext: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 8,
    fontStyle: 'italic',
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 16,
    marginBottom: 12,
  },
  emptyState: {
    backgroundColor: '#1E293B',
    padding: 24,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 16,
    color: '#94A3B8',
  },
  emptySubtext: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 4,
    textAlign: 'center',
  },
  assignmentCard: {
    backgroundColor: '#1E293B',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#3B82F6',
  },
  assignmentTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  assignmentDetails: {
    fontSize: 14,
    color: '#94A3B8',
    marginBottom: 4,
  },
  assignmentTime: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 8,
  },
  assignmentActions: {
    flexDirection: 'row',
    marginTop: 12,
    gap: 8,
  },
  siteCard: {
    backgroundColor: '#1E293B',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  siteIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 12,
  },
  siteInfo: {
    flex: 1,
  },
  siteName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  siteAddress: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 4,
  },
  footer: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
    backgroundColor: '#1E293B',
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  button: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  acceptButton: {
    backgroundColor: '#10B981',
  },
  completeButton: {
    backgroundColor: '#3B82F6',
  },
  availableButton: {
    backgroundColor: '#10B981',
  },
  busyButton: {
    backgroundColor: '#EF4444',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
});