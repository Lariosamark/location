// AdminLocation.js - With Coordinate Input & Reverse Geocoding + Zoom Controls
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Dimensions,
  Modal,
  Platform,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { supabase } from '../../lib/supabase';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';

const { width, height } = Dimensions.get('window');

// Free Geocoding Service (Nominatim - OpenStreetMap)
const GEOCODING_SERVICE = 'nominatim';

export default function AdminLocation() {
  const router = useRouter();
  const { profiles } = useAuth();
  const mapRef = React.useRef(null);
  const [employees, setEmployees] = useState([]);
  const [sites, setSites] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [selectedSite, setSelectedSite] = useState(null);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showCreateSiteModal, setShowCreateSiteModal] = useState(false);
  const [showSiteDetailsModal, setShowSiteDetailsModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [geocoding, setGeocoding] = useState(false);
  const [selectedMapLocation, setSelectedMapLocation] = useState(null);
  const [mapRegion, setMapRegion] = useState({
    latitude: 8.4542,
    longitude: 124.6319,
    latitudeDelta: 0.1,
    longitudeDelta: 0.1,
  });

  // New site form state
  const [newSite, setNewSite] = useState({
    name: '',
    latitude: '',
    longitude: '',
    address: '',
    description: '',
    color: '#3B82F6',
  });

  const siteColors = [
    '#3B82F6', '#EF4444', '#10B981', '#F59E0B',
    '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16'
  ];

  useEffect(() => {
    loadEmployees();
    loadSites();

    const employeeLocationSubscription = supabase
      .channel('employee_locations')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'employee_locations'
      }, handleLocationUpdate)
      .subscribe();

    const employeeSubscription = supabase
      .channel('employees')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'profiles'
      }, () => loadEmployees())
      .subscribe();

    const sitesSubscription = supabase
      .channel('sites')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'sites'
      }, () => loadSites())
      .subscribe();

    const interval = setInterval(loadEmployees, 5000);

    return () => {
      supabase.removeChannel(employeeLocationSubscription);
      supabase.removeChannel(employeeSubscription);
      supabase.removeChannel(sitesSubscription);
      clearInterval(interval);
    };
  }, []);

  const loadEmployees = async () => {
    try {
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'employees')
        .order('full_name');

      if (profilesError) {
        console.error('Error loading profiles:', profileError);
        return;
      }

      if (!profilesData || profilesData.length === 0) {
        console.log('No employees found');
        setEmployees([]);
        setLoading(false);
        return;
      }

      const { data: locationData, error: locationError } = await supabase
        .from('employee_locations')
        .select('*');

      if (locationError) {
        console.error('Error loading locations:', locationError);
      }

      const { data: assignmentData, error: assignmentError } = await supabase
        .from('assignments')
        .select('*, sites(*)')
        .eq('status', 'active');

      if (assignmentError) {
        console.error('Error loading assignments:', assignmentError);
      }

      const formattedEmployees = profilesData.map(emp => {
        const location = locationData?.find(loc => loc.employee_id === emp.id);
        const assignment = assignmentData?.find(assign => assign.employee_id === emp.id);

        return {
          id: emp.id,
          name: emp.full_name || emp.email,
          email: emp.email,
          position: emp.role || 'Employee',
          status: assignment ? 'assigned' : (emp.status || 'available'),
          location: location || null,
          assignedSite: assignment?.sites || null,
          assignment: assignment || null,
        };
      });

      setEmployees(formattedEmployees);
      setLoading(false);
    } catch (error) {
      console.error('Error loading employees:', error);
      setLoading(false);
    }
  };

   const loadSites = async () => {
     try {
       const { data, error } = await supabase
         .from('sites')
         .select('*')
         .order('name');

       if (error) {
         console.error('Error loading sites:', error);
         return;
       }

       if (!data || data.length === 0) {
         console.log('No sites found');
         setSites([]);
         return;
       }

       // Load assignments separately to avoid foreign key issues
       const { data: assignmentData, error: assignmentError } = await supabase
         .from('assignments')
         .select('employee_id, site_id')
         .eq('status', 'active');

       if (assignmentError) {
         console.error('Error loading assignment counts:', assignmentError);
       }

       // Load profiles for assigned employees
       const employeeIds = assignmentData?.map(a => a.employee_id) || [];
       let profilesData = [];

       if (employeeIds.length > 0) {
         const { data: profiles, error: profilesError } = await supabase
           .from('profiles')
           .select('id, full_name, email')
           .in('id', employeeIds);

         if (!profilesError) {
           profilesData = profiles || [];
         }
       }

       const formattedSites = data.map(site => {
         const siteAssignments = assignmentData?.filter(a => a.site_id === site.id) || [];

         // Enrich assignments with profile data
         const enrichedAssignments = siteAssignments.map(assignment => {
           const profiles = profilesData.find(p => p.id === assignment.employee_id);
           return {
             ...assignment,
             profiles: profiles || null
           };
         });

         return {
           ...site,
           assignedCount: siteAssignments.length,
           assignedEmployees: enrichedAssignments,
         };
       });

       setSites(formattedSites);
     } catch (error) {
       console.error('Error loading sites:', error);
     }
   };

  const handleLocationUpdate = (payload) => {
    console.log('Location updated:', payload);
    loadEmployees();
  };

  // Reverse Geocoding - Get address from coordinates
  const reverseGeocode = async (latitude, longitude) => {
    setGeocoding(true);
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`;

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'LocationTrackerApp/1.0'
        }
      });
      const data = await response.json();

      setGeocoding(false);
      if (data && data.display_name) {
        return data.display_name;
      }
      return `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
    } catch (error) {
      setGeocoding(false);
      console.error('Reverse geocoding error:', error);
      return `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
    }
  };

  // Handle coordinate input changes
  const handleCoordinateChange = async (field, value) => {
    setNewSite({ ...newSite, [field]: value });

    // Auto-fetch address when both coordinates are valid
    const lat = field === 'latitude' ? value : newSite.latitude;
    const lon = field === 'longitude' ? value : newSite.longitude;

    const latNum = parseFloat(lat);
    const lonNum = parseFloat(lon);

    if (!isNaN(latNum) && !isNaN(lonNum) &&
        latNum >= -90 && latNum <= 90 &&
        lonNum >= -180 && lonNum <= 180) {

      setSelectedMapLocation({
        latitude: latNum,
        longitude: lonNum,
      });

      setMapRegion({
        latitude: latNum,
        longitude: lonNum,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      });

      // Auto-fetch address if not manually entered
      if (!newSite.address) {
        const address = await reverseGeocode(latNum, lonNum);
        setNewSite(prev => ({ ...prev, address }));
      }
    }
  };

  const handleBack = () => {
    router.back();
  };

  const handleMapPress = (event) => {
    if (showCreateSiteModal) {
      const { latitude, longitude } = event.nativeEvent.coordinate;
      setSelectedMapLocation({ latitude, longitude });
      setNewSite({
        ...newSite,
        latitude: latitude.toFixed(6),
        longitude: longitude.toFixed(6)
      });

      // Auto-fetch address
      reverseGeocode(latitude, longitude).then(address => {
        setNewSite(prev => ({ ...prev, address }));
      });
    }
  };

  const openCreateSiteModal = () => {
    setShowCreateSiteModal(true);
    setSelectedMapLocation(null);
    setNewSite({
      name: '',
      latitude: '',
      longitude: '',
      address: '',
      description: '',
      color: '#3B82F6',
    });
  };

  const createSite = async () => {
    if (!newSite.name.trim()) {
      Alert.alert('Error', 'Please enter a site name');
      return;
    }

    if (!newSite.latitude || !newSite.longitude) {
      Alert.alert('Error', 'Please enter latitude and longitude');
      return;
    }

    const lat = parseFloat(newSite.latitude);
    const lon = parseFloat(newSite.longitude);

    if (isNaN(lat) || isNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      Alert.alert('Error', 'Invalid coordinates. Latitude must be between -90 and 90, Longitude between -180 and 180');
      return;
    }

    if (!selectedMapLocation) {
      Alert.alert('Error', 'Please wait for location to be detected or tap the map');
      return;
    }

    try {
      const { data, error } = await supabase
        .from('sites')
        .insert({
          name: newSite.name.trim(),
          address: newSite.address.trim() || `${lat.toFixed(6)}, ${lon.toFixed(6)}`,
          description: newSite.description.trim(),
          latitude: selectedMapLocation.latitude,
          longitude: selectedMapLocation.longitude,
          color: newSite.color,
          created_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (error) throw error;

      Alert.alert('Success', `Site "${newSite.name}" created successfully!`);
      setShowCreateSiteModal(false);
      setSelectedMapLocation(null);
      loadSites();
    } catch (error) {
      console.error('Error creating site:', error);
      Alert.alert('Error', error.message || 'Failed to create site');
    }
  };

  const deleteSite = async (siteId, siteName) => {
    Alert.alert(
      'Delete Site',
      `Are you sure you want to delete "${siteName}"? This will also cancel all active assignments to this site.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error: assignError } = await supabase
                .from('assignments')
                .update({ status: 'cancelled' })
                .eq('site_id', siteId)
                .eq('status', 'active');

              if (assignError) throw assignError;

              const { error: deleteError } = await supabase
                .from('sites')
                .delete()
                .eq('id', siteId);

              if (deleteError) throw deleteError;

              Alert.alert('Success', 'Site deleted successfully');
              setShowSiteDetailsModal(false);
              loadSites();
              loadEmployees();
            } catch (error) {
              console.error('Error deleting site:', error);
              Alert.alert('Error', 'Failed to delete site');
            }
          },
        },
      ]
    );
  };

  const viewSiteDetails = (site) => {
    setSelectedSite(site);
    setShowSiteDetailsModal(true);
  };

  const assignEmployeeToSite = async () => {
    if (!selectedEmployee || !selectedSite) {
      Alert.alert('Error', 'Please select both an employee and a site');
      return;
    }

    if (!selectedEmployee.id || !selectedSite.id) {
      Alert.alert('Error', 'Invalid employee or site ID');
      return;
    }

    try {
      const { data: existingAssignment, error: checkError } = await supabase
        .from('assignments')
        .select('id')
        .eq('employee_id', selectedEmployee.id)
        .eq('status', 'active')
        .single();

      if (checkError && checkError.code !== 'PGRST116') {
        throw checkError;
      }

      if (existingAssignment) {
        Alert.alert('Error', 'Employee already has an active assignment');
        return;
      }

      const { data, error } = await supabase
        .from('assignments')
        .insert({
          employee_id: selectedEmployee.id,
          site_id: selectedSite.id,
          status: 'active',
          assigned_by: profiles?.id || 'admin',
          created_at: new Date().toISOString(),
          accepted: false,
        })
        .select()
        .single();

      if (error) throw error;

      Alert.alert('Success', `${selectedEmployee.name} assigned to ${selectedSite.name}`);
      setShowAssignModal(false);
      setSelectedEmployee(null);
      setSelectedSite(null);
      loadEmployees();
      loadSites();
    } catch (error) {
      console.error('Error assigning employee:', error);
      Alert.alert('Error', error.message || 'Failed to assign employee');
    }
  };

  const unassignEmployee = async (employeeId, employeeName) => {
    Alert.alert(
      'Unassign Employee',
      `Unassign ${employeeName} from their current site?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unassign',
          onPress: async () => {
            try {
              const { error } = await supabase
                .from('assignments')
                .update({ status: 'cancelled' })
                .eq('employee_id', employeeId)
                .eq('status', 'active');

              if (error) throw error;

              Alert.alert('Success', 'Employee unassigned');
              loadEmployees();
              loadSites();
            } catch (error) {
              console.error('Error unassigning employee:', error);
              Alert.alert('Error', 'Failed to unassign employee');
            }
          },
        },
      ]
    );
  };

  const getEmployeeMarkerColor = (employee) => {
    if (employee.status === 'available') return '#10B981';
    if (employee.status === 'assigned') return '#EF4444';
    if (employee.status === 'busy') return '#F59E0B';
    return '#6B7280';
  };

  // Zoom Controls
  const handleZoomIn = () => {
    if (mapRef.current) {
      const newRegion = {
        ...mapRegion,
        latitudeDelta: mapRegion.latitudeDelta / 2,
        longitudeDelta: mapRegion.longitudeDelta / 2,
      };
      mapRef.current.animateToRegion(newRegion, 300);
      setMapRegion(newRegion);
    }
  };

  const handleZoomOut = () => {
    if (mapRef.current) {
      const newRegion = {
        ...mapRegion,
        latitudeDelta: mapRegion.latitudeDelta * 2,
        longitudeDelta: mapRegion.longitudeDelta * 2,
      };
      mapRef.current.animateToRegion(newRegion, 300);
      setMapRegion(newRegion);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text style={styles.loadingText}>Loading map data...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={handleBack}>
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Location Manager</Text>
        <TouchableOpacity style={styles.addButton} onPress={openCreateSiteModal}>
          <Text style={styles.addButtonText}>+ Site</Text>
        </TouchableOpacity>
      </View>

      {/* Map */}
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={styles.map}
        initialRegion={mapRegion}
        region={showCreateSiteModal && selectedMapLocation ? mapRegion : undefined}
        onRegionChangeComplete={setMapRegion}
        onPress={showCreateSiteModal ? handleMapPress : undefined}
        scrollEnabled={!showCreateSiteModal}
        zoomEnabled={!showCreateSiteModal}
      >
        {/* Employee Markers */}
        {employees.map((employee) => (
          employee.location?.latitude && employee.location?.longitude ? (
            <Marker
              key={`employee-${employee.id}`}
              coordinate={{
                latitude: employee.location.latitude,
                longitude: employee.location.longitude,
              }}
              pinColor={getEmployeeMarkerColor(employee)}
              title={employee.name}
              description={employee.status}
            />
          ) : null
        ))}

        {/* Site Markers */}
        {sites.map((sites) => (
          sites.latitude && sites.longitude ? (
            <Marker
              key={`site-${sites.id}`}
              coordinate={{
                latitude: parseFloat(sites.latitude),
                longitude: parseFloat(sites.longitude),
              }}
              pinColor={sites.color || '#3B82F6'}
              title={sites.name}
              description={`${sites.assignedCount} assigned`}
              onPress={() => viewSiteDetails(sites)}
            />
          ) : null
        ))}

        {/* New Site Marker (while creating) */}
        {showCreateSiteModal && selectedMapLocation && (
          <Marker
            coordinate={selectedMapLocation}
            pinColor="#10B981"
            title="New Site Location"
          />
        )}

        {/* Assignment Lines */}
        {employees
          .filter(emp => emp.status === 'assigned' && emp.location && emp.assignedSite)
          .map((employee) => {
            if (!employee.assignedSite?.latitude || !employee.assignedSite?.longitude) {
              return null;
            }

            return (
              <Polyline
                key={`line-${employee.id}`}
                coordinates={[
                  {
                    latitude: employee.location.latitude,
                    longitude: employee.location.longitude,
                  },
                  {
                    latitude: parseFloat(employee.assignedSite.latitude),
                    longitude: parseFloat(employee.assignedSite.longitude),
                  },
                ]}
                strokeColor="#3B82F6"
                strokeWidth={2}
                lineDashPattern={[5, 5]}
              />
            );
          })}
      </MapView>

      {/* Zoom Controls */}
      <View style={styles.zoomControls}>
        <TouchableOpacity style={styles.zoomButton} onPress={handleZoomIn}>
          <Text style={styles.zoomButtonText}>+</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.zoomButton} onPress={handleZoomOut}>
          <Text style={styles.zoomButtonText}>−</Text>
        </TouchableOpacity>
      </View>

      {/* Bottom Panel */}
      <View style={styles.bottomPanel}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{employees.length}</Text>
            <Text style={styles.statLabel}>Employees</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>
              {employees.filter(e => e.status === 'available').length}
            </Text>
            <Text style={styles.statLabel}>Available</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>
              {employees.filter(e => e.status === 'assigned').length}
            </Text>
            <Text style={styles.statLabel}>Assigned</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{sites.length}</Text>
            <Text style={styles.statLabel}>Sites</Text>
          </View>
        </ScrollView>

        <TouchableOpacity
          style={styles.assignButton}
          onPress={() => setShowAssignModal(true)}
        >
          <Text style={styles.assignButtonText}>Assign Employee to Site</Text>
        </TouchableOpacity>
      </View>

      {/* Create Site Modal */}
      <Modal
        visible={showCreateSiteModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowCreateSiteModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.modalTitle}>Create New Site</Text>

              <Text style={styles.inputLabel}>Site Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter site name"
                placeholderTextColor="#64748B"
                value={newSite.name}
                onChangeText={(text) => setNewSite({ ...newSite, name: text })}
              />

              <View style={styles.coordinateRow}>
                <View style={styles.coordinateField}>
                  <Text style={styles.inputLabel}>Latitude *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g., 8.4542"
                    placeholderTextColor="#64748B"
                    value={newSite.latitude}
                    onChangeText={(text) => handleCoordinateChange('latitude', text)}
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.coordinateField}>
                  <Text style={styles.inputLabel}>Longitude *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g., 124.6319"
                    placeholderTextColor="#64748B"
                    value={newSite.longitude}
                    onChangeText={(text) => handleCoordinateChange('longitude', text)}
                    keyboardType="numeric"
                  />
                </View>
              </View>
              <Text style={styles.helperText}>
                💡 Or tap the map to select location
              </Text>

              {geocoding && (
                <View style={styles.geocodingIndicator}>
                  <ActivityIndicator size="small" color="#3B82F6" />
                  <Text style={styles.geocodingText}>Finding address...</Text>
                </View>
              )}

              <Text style={styles.inputLabel}>Site Address</Text>
              <TextInput
                style={styles.input}
                placeholder="Auto-filled from coordinates (or enter manually)"
                placeholderTextColor="#64748B"
                value={newSite.address}
                onChangeText={(text) => setNewSite({ ...newSite, address: text })}
              />
              <Text style={styles.helperText}>
                Address will auto-fill based on coordinates
              </Text>

              <Text style={styles.inputLabel}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Enter description (optional)"
                placeholderTextColor="#64748B"
                value={newSite.description}
                onChangeText={(text) => setNewSite({ ...newSite, description: text })}
                multiline
                numberOfLines={3}
              />

              <Text style={styles.inputLabel}>Marker Color</Text>
              <ScrollView horizontal style={styles.colorPicker}>
                {siteColors.map((color) => (
                  <TouchableOpacity
                    key={color}
                    style={[
                      styles.colorOption,
                      { backgroundColor: color },
                      newSite.color === color && styles.colorOptionSelected,
                    ]}
                    onPress={() => setNewSite({ ...newSite, color })}
                  />
                ))}
              </ScrollView>

              <Text style={styles.inputLabel}>
                Location {selectedMapLocation ? '✓ Set' : '(Enter coordinates or tap map)'}
              </Text>
              {selectedMapLocation ? (
                <View style={styles.locationSelectedCard}>
                  <Text style={styles.locationCoords}>
                    📍 {selectedMapLocation.latitude.toFixed(6)}, {selectedMapLocation.longitude.toFixed(6)}
                  </Text>
                  <TouchableOpacity
                    style={styles.changeLocationButton}
                    onPress={() => {
                      setSelectedMapLocation(null);
                      setNewSite(prev => ({ ...prev, latitude: '', longitude: '', address: '' }));
                    }}
                  >
                    <Text style={styles.changeLocationText}>Clear Location</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.locationInstructionCard}>
                  <Text style={styles.locationInstructionText}>
                    💡 Enter coordinates above or tap the map to select location
                  </Text>
                </View>
              )}

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[styles.modalButton, styles.cancelButton]}
                  onPress={() => {
                    setShowCreateSiteModal(false);
                    setSelectedMapLocation(null);
                  }}
                >
                  <Text style={styles.buttonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalButton, styles.confirmButton]}
                  onPress={createSite}
                >
                  <Text style={styles.buttonText}>Create Site</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Site Details Modal */}
      <Modal
        visible={showSiteDetailsModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowSiteDetailsModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{selectedSite?.name}</Text>

            <View style={styles.siteDetailCard}>
              <Text style={styles.siteDetailLabel}>Coordinates</Text>
              <Text style={styles.siteDetailValue}>
                {selectedSite?.latitude}, {selectedSite?.longitude}
              </Text>
            </View>

            <View style={styles.siteDetailCard}>
              <Text style={styles.siteDetailLabel}>Address</Text>
              <Text style={styles.siteDetailValue}>{selectedSite?.address}</Text>
            </View>

            {selectedSite?.description && (
              <View style={styles.siteDetailCard}>
                <Text style={styles.siteDetailLabel}>Description</Text>
                <Text style={styles.siteDetailValue}>{selectedSite.description}</Text>
              </View>
            )}

            <Text style={styles.sectionLabel}>
              Assigned Employees ({selectedSite?.assignedCount || 0})
            </Text>
            <ScrollView style={styles.employeeList}>
              {selectedSite?.assignedEmployees?.length > 0 ? (
                selectedSite.assignedEmployees.map((assignment, index) => (
                  <View key={index} style={styles.employeeItem}>
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemName}>
                        {assignment.profiles?.full_name || assignment.profiles?.email || 'Unknown'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.unassignButton}
                      onPress={() => unassignEmployee(assignment.employee_id, assignment.profiles?.full_name || 'Employee')}
                    >
                      <Text style={styles.unassignButtonText}>Unassign</Text>
                    </TouchableOpacity>
                  </View>
                ))
              ) : (
                <Text style={styles.emptyText}>No employees assigned</Text>
              )}
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalButton, styles.deleteButton]}
                onPress={() => deleteSite(selectedSite?.id, selectedSite?.name)}
              >
                <Text style={styles.buttonText}>Delete Site</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowSiteDetailsModal(false)}
              >
                <Text style={styles.buttonText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Assignment Modal */}
      <Modal
        visible={showAssignModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowAssignModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Assign Employee to Site</Text>

            <Text style={styles.sectionLabel}>Select Employee</Text>
            <ScrollView style={styles.selectionList}>
              {employees.filter(e => e.status === 'available').length === 0 ? (
                <Text style={styles.emptyText}>No available employees</Text>
              ) : (
                employees
                  .filter(e => e.status === 'available')
                  .map((employee) => (
                    <TouchableOpacity
                      key={employee.id}
                      style={[
                        styles.listItem,
                        selectedEmployee?.id === employee.id && styles.selectedItem,
                      ]}
                      onPress={() => setSelectedEmployee(employee)}
                    >
                      <View style={[
                        styles.statusDot,
                        { backgroundColor: getEmployeeMarkerColor(employee) }
                      ]} />
                      <View style={styles.itemInfo}>
                        <Text style={styles.itemName}>{employee.name}</Text>
                        <Text style={styles.itemDetail}>{employee.position}</Text>
                      </View>
                    </TouchableOpacity>
                  ))
              )}
            </ScrollView>

            <Text style={styles.sectionLabel}>Select Site</Text>
            <ScrollView style={styles.selectionList}>
              {sites.length === 0 ? (
                <Text style={styles.emptyText}>No sites available</Text>
              ) : (
                sites.map((site) => (
                  <TouchableOpacity
                    key={site.id}
                    style={[
                      styles.listItem,
                      selectedSite?.id === site.id && styles.selectedItem,
                    ]}
                    onPress={() => setSelectedSite(site)}
                  >
                    <View style={[
                      styles.statusDot,
                      { backgroundColor: site.color || '#3B82F6' }
                    ]} />
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemName}>{site.name}</Text>
                      <Text style={styles.itemDetail}>
                        {site.assignedCount} assigned
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => {
                  setShowAssignModal(false);
                  setSelectedEmployee(null);
                  setSelectedSite(null);
                }}
              >
                <Text style={styles.buttonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.confirmButton]}
                onPress={assignEmployeeToSite}
              >
                <Text style={styles.buttonText}>Assign</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  header: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 50 : 40,
    paddingBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  backButton: {
    padding: 8,
  },
  backButtonText: {
    fontSize: 28,
    color: '#3B82F6',
    fontWeight: 'bold',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
    flex: 1,
    textAlign: 'center',
  },
  addButton: {
    backgroundColor: '#10B981',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  map: {
    flex: 1,
  },
  zoomControls: {
    position: 'absolute',
    right: 16,
    top: Platform.OS === 'ios' ? 120 : 100,
    backgroundColor: '#1E293B',
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#334155',
  },
  zoomButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  zoomButtonText: {
    fontSize: 24,
    color: '#3B82F6',
    fontWeight: 'bold',
  },
  bottomPanel: {
    backgroundColor: '#1E293B',
    padding: 16,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  statCard: {
    backgroundColor: '#334155',
    padding: 16,
    borderRadius: 12,
    marginRight: 12,
    minWidth: 100,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  statLabel: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 4,
  },
  assignButton: {
    backgroundColor: '#3B82F6',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  assignButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1E293B',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    width: width,
    maxHeight: height * 0.8,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 20,
    textAlign: 'center',
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94A3B8',
    marginTop: 12,
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#334155',
    borderRadius: 8,
    padding: 12,
    color: '#FFFFFF',
    fontSize: 16,
  },
  coordinateRow: {
    flexDirection: 'row',
    gap: 12,
  },
  coordinateField: {
    flex: 1,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  helperText: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
    marginBottom: 8,
    fontStyle: 'italic',
  },
  geocodingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 8,
    padding: 8,
    backgroundColor: '#334155',
    borderRadius: 6,
  },
  geocodingText: {
    marginLeft: 8,
    fontSize: 12,
    color: '#3B82F6',
    fontStyle: 'italic',
  },
  locationSelectedCard: {
    backgroundColor: '#10B981',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  locationCoords: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
    marginBottom: 8,
  },
  changeLocationButton: {
    backgroundColor: '#FFFFFF',
    padding: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  changeLocationText: {
    color: '#10B981',
    fontSize: 12,
    fontWeight: 'bold',
  },
  locationInstructionCard: {
    backgroundColor: '#3B82F6',
    padding: 16,
    borderRadius: 8,
    marginBottom: 12,
  },
  locationInstructionText: {
    fontSize: 14,
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: 20,
  },
  colorPicker: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  colorOption: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorOptionSelected: {
    borderColor: '#FFFFFF',
    borderWidth: 3,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94A3B8',
    marginTop: 12,
    marginBottom: 8,
  },
  selectionList: {
    maxHeight: 150,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#334155',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  selectedItem: {
    backgroundColor: '#3B82F6',
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 12,
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  itemDetail: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  emptyText: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    padding: 20,
  },
  siteDetailCard: {
    backgroundColor: '#334155',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  siteDetailLabel: {
    fontSize: 12,
    color: '#94A3B8',
    marginBottom: 4,
  },
  siteDetailValue: {
    fontSize: 14,
    color: '#FFFFFF',
  },
  employeeList: {
    maxHeight: 200,
    marginBottom: 12,
  },
  employeeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#334155',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  unassignButton: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  unassignButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  modalActions: {
    flexDirection: 'row',
    marginTop: 20,
    gap: 12,
  },
  modalButton: {
    flex: 1,
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#64748B',
  },
  confirmButton: {
    backgroundColor: '#10B981',
  },
  deleteButton: {
    backgroundColor: '#EF4444',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
});