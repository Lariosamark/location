// supabaseClient.js - Complete Supabase Configuration
import 'react-native-url-polyfill/auto'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient } from '@supabase/supabase-js'
import { Platform } from 'react-native'

const supabaseUrl = 'https://pflyvslnbbsebjzjhbah.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBmbHl2c2xuYmJzZWJqempoYmFoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjgyODU1MjYsImV4cCI6MjA4Mzg2MTUyNn0.90wrOfpdjdMDI9Z2evbRxi85cj3r4PIwjDZtjqUqndw';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: Platform.OS === 'web' ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web',
  },
})

// ============================================
// AUTHENTICATION FUNCTIONS
// ============================================

/**
 * Sign up a new user
 */
export const signUp = async (email, password, userData = {}) => {
  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: userData,
      },
    });

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error signing up:', error);
    return { data: null, error };
  }
};

/**
 * Sign in with email and password
 */
export const signIn = async (email, password) => {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error signing in:', error);
    return { data: null, error };
  }
};

/**
 * Sign out current user
 */
export const signOut = async () => {
  try {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    return { error: null };
  } catch (error) {
    console.error('Error signing out:', error);
    return { error };
  }
};

/**
 * Get current session
 */
export const getSession = async () => {
  try {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) throw error;
    return { session, error: null };
  } catch (error) {
    console.error('Error getting session:', error);
    return { session: null, error };
  }
};

/**
 * Get current user
 */
export const getCurrentUser = async () => {
  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) throw error;
    return { user, error: null };
  } catch (error) {
    console.error('Error getting user:', error);
    return { user: null, error };
  }
};

// ============================================
// PROFILE FUNCTIONS (Replaces Employee Functions)
// ============================================

/**
 * Get profile by ID
 */
export const getProfileById = async (profileId) => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', profileId)
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching profile:', error);
    return { data: null, error };
  }
};

/**
 * Get all profiles (employees and admins)
 */
export const getAllProfiles = async () => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('full_name');

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching profiles:', error);
    return { data: null, error };
  }
};

/**
 * Get all employees (profiles with role = employee)
 */
export const getAllEmployees = async () => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('role', 'employee')
      .order('full_name');

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching employees:', error);
    return { data: null, error };
  }
};

/**
 * Get all employees with their current locations
 */
export const getAllEmployeesWithLocations = async () => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select(`
        *,
        employee_locations (
          latitude,
          longitude,
          accuracy,
          recorded_at
        )
      `)
      .eq('role', 'employee')
      .order('full_name');

    if (error) throw error;

    // Format data to have location as a single object
    const formattedData = data?.map(emp => ({
      ...emp,
      location: emp.employee_locations?.[0] || null,
      employee_locations: undefined,
    }));

    return { data: formattedData, error: null };
  } catch (error) {
    console.error('Error fetching employees with locations:', error);
    return { data: null, error };
  }
};

/**
 * Update profile data
 */
export const updateProfile = async (profileId, updates) => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', profileId)
      .select()
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error updating profile:', error);
    return { data: null, error };
  }
};

/**
 * Delete profile
 */
export const deleteProfile = async (profileId) => {
  try {
    const { error } = await supabase
      .from('profiles')
      .delete()
      .eq('id', profileId);

    if (error) throw error;
    return { error: null };
  } catch (error) {
    console.error('Error deleting profile:', error);
    return { error };
  }
};

// ============================================
// EMPLOYEE-SPECIFIC DATA FUNCTIONS
// ============================================

/**
 * Get employee-specific data by profile ID
 */
export const getEmployeeData = async (profileId) => {
  try {
    const { data, error } = await supabase
      .from('employees')
      .select('*')
      .eq('id', profileId)
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching employee data:', error);
    return { data: null, error };
  }
};

/**
 * Update employee-specific data
 */
export const updateEmployeeData = async (profileId, updates) => {
  try {
    const { data, error } = await supabase
      .from('employees')
      .upsert({
        id: profileId,
        ...updates
      })
      .select()
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error updating employee data:', error);
    return { data: null, error };
  }
};

// ============================================
// LOCATION FUNCTIONS
// ============================================

/**
 * Update employee location
 */
export const updateEmployeeLocation = async (employeeId, latitude, longitude, accuracy = null) => {
  try {
    const { data, error } = await supabase
      .from('employee_locations')
      .insert({
        employee_id: employeeId,
        latitude,
        longitude,
        accuracy,
        recorded_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error updating location:', error);
    return { data: null, error };
  }
};

/**
 * Get employee's current location
 */
export const getEmployeeLocation = async (employeeId) => {
  try {
    const { data, error } = await supabase
      .from('employee_locations')
      .select('*')
      .eq('employee_id', employeeId)
      .order('recorded_at', { ascending: false })
      .limit(1)
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching location:', error);
    return { data: null, error };
  }
};

/**
 * Get all employee locations
 */
export const getAllEmployeeLocations = async () => {
  try {
    const { data, error } = await supabase
      .from('employee_locations')
      .select(`
        *,
        profiles!employee_id (
          id,
          full_name,
          position,
          role
        )
      `)
      .order('recorded_at', { ascending: false });

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching all locations:', error);
    return { data: null, error };
  }
};

// ============================================
// SITE FUNCTIONS
// ============================================

/**
 * Get all sites
 */
export const getAllSites = async () => {
  try {
    const { data, error } = await supabase
      .from('sites')
      .select('*')
      .order('name');

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching sites:', error);
    return { data: null, error };
  }
};

/**
 * Get site by ID
 */
export const getSiteById = async (siteId) => {
  try {
    const { data, error } = await supabase
      .from('sites')
      .select('*')
      .eq('id', siteId)
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching site:', error);
    return { data: null, error };
  }
};

/**
 * Create a new site
 */
export const createSite = async (siteData) => {
  try {
    const { data, error } = await supabase
      .from('sites')
      .insert(siteData)
      .select()
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error creating site:', error);
    return { data: null, error };
  }
};

/**
 * Update site data
 */
export const updateSite = async (siteId, updates) => {
  try {
    const { data, error } = await supabase
      .from('sites')
      .update(updates)
      .eq('id', siteId)
      .select()
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error updating site:', error);
    return { data: null, error };
  }
};

/**
 * Delete site
 */
export const deleteSite = async (siteId) => {
  try {
    const { error } = await supabase
      .from('sites')
      .delete()
      .eq('id', siteId);

    if (error) throw error;
    return { error: null };
  } catch (error) {
    console.error('Error deleting site:', error);
    return { error };
  }
};

// ============================================
// ASSIGNMENT FUNCTIONS
// ============================================

/**
 * Get employee's assignments
 */
export const getEmployeeAssignments = async (employeeId, status = 'active') => {
  try {
    const query = supabase
      .from('assignments')
      .select(`
        *,
        sites (*)
      `)
      .eq('employee_id', employeeId)
      .order('created_at', { ascending: false });

    if (status) {
      query.eq('status', status);
    }

    const { data, error } = await query;

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching assignments:', error);
    return { data: null, error };
  }
};

/**
 * Get site's assignments
 */
export const getSiteAssignments = async (siteId, status = 'active') => {
  try {
    const query = supabase
      .from('assignments')
      .select(`
        *,
        profiles!employee_id (*)
      `)
      .eq('site_id', siteId)
      .order('created_at', { ascending: false });

    if (status) {
      query.eq('status', status);
    }

    const { data, error } = await query;

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching site assignments:', error);
    return { data: null, error };
  }
};

/**
 * Get all assignments
 */
export const getAllAssignments = async () => {
  try {
    const { data, error } = await supabase
      .from('assignments')
      .select(`
        *,
        profiles!employee_id (*),
        sites (*)
      `)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching all assignments:', error);
    return { data: null, error };
  }
};

/**
 * Create new assignment (Admin only)
 */
export const createAssignment = async (employeeId, siteId, assignedBy, notes = null) => {
  try {
    const { data: assignment, error: assignError } = await supabase
      .from('assignments')
      .insert({
        employee_id: employeeId,
        site_id: siteId,
        assigned_by: assignedBy,
        status: 'active',
        notes,
        created_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (assignError) throw assignError;

    return { data: assignment, error: null };
  } catch (error) {
    console.error('Error creating assignment:', error);
    return { data: null, error };
  }
};

/**
 * Accept assignment (Employee)
 */
export const acceptAssignment = async (assignmentId) => {
  try {
    const { data, error } = await supabase
      .from('assignments')
      .update({
        accepted: true,
        accepted_at: new Date().toISOString(),
      })
      .eq('id', assignmentId)
      .select()
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error accepting assignment:', error);
    return { data: null, error };
  }
};

/**
 * Complete assignment (Employee)
 */
export const completeAssignment = async (assignmentId) => {
  try {
    const { data, error } = await supabase
      .from('assignments')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
      })
      .eq('id', assignmentId)
      .select()
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error completing assignment:', error);
    return { data: null, error };
  }
};

/**
 * Cancel assignment (Admin)
 */
export const cancelAssignment = async (assignmentId) => {
  try {
    const { data, error } = await supabase
      .from('assignments')
      .update({
        status: 'cancelled',
      })
      .eq('id', assignmentId)
      .select()
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error cancelling assignment:', error);
    return { data: null, error };
  }
};

// ============================================
// REAL-TIME SUBSCRIPTIONS
// ============================================

/**
 * Subscribe to location updates (Admin)
 */
export const subscribeToLocationUpdates = (callback) => {
  return supabase
    .channel('employee_locations_changes')
    .on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'employee_locations'
    }, callback)
    .subscribe();
};

/**
 * Subscribe to profile updates
 */
export const subscribeToProfileUpdates = (callback) => {
  return supabase
    .channel('profile_changes')
    .on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'profiles'
    }, callback)
    .subscribe();
};

/**
 * Subscribe to assignment updates for specific employee
 */
export const subscribeToAssignmentUpdates = (employeeId, callback) => {
  return supabase
    .channel(`assignment_updates_${employeeId}`)
    .on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'assignments',
      filter: `employee_id=eq.${employeeId}`
    }, callback)
    .subscribe();
};

/**
 * Subscribe to all assignment updates (Admin)
 */
export const subscribeToAllAssignments = (callback) => {
  return supabase
    .channel('all_assignments')
    .on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'assignments'
    }, callback)
    .subscribe();
};

/**
 * Subscribe to site updates
 */
export const subscribeToSiteUpdates = (callback) => {
  return supabase
    .channel('site_changes')
    .on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'sites'
    }, callback)
    .subscribe();
};

/**
 * Unsubscribe from a channel
 */
export const unsubscribeChannel = (channel) => {
  return supabase.removeChannel(channel);
};

/**
 * Unsubscribe from all channels
 */
export const unsubscribeAll = () => {
  return supabase.removeAllChannels();
};

// ============================================
// UTILITY FUNCTIONS
// ============================================

/**
 * Calculate distance between two coordinates (Haversine formula)
 */
export const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Radius of Earth in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  return distance; // Returns distance in kilometers
};

/**
 * Get formatted distance string
 */
export const getFormattedDistance = (lat1, lon1, lat2, lon2) => {
  const distance = calculateDistance(lat1, lon1, lat2, lon2);
  if (distance < 1) {
    return `${(distance * 1000).toFixed(0)} m`;
  }
  return `${distance.toFixed(1)} km`;
};