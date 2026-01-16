import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Modal,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [showEULA, setShowEULA] = useState(false);
  const { signIn } = useAuth();
  const router = useRouter();

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    if (!agreedToTerms) {
      Alert.alert('Terms Required', 'Please agree to the Terms and Conditions to continue');
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await signIn(email, password);

      if (error) {
        setLoading(false);
        Alert.alert('Login Failed', error.message);
        return;
      }

      // Fetch user profile to get role
      if (data?.user) {
        let userRole = null;
        let profilesData = null;

        // First, try to fetch from profiles table (for admins, managers)
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', data.user.id)
          .single();

        if (!profilesError && profiles) {
          profilesData = profiles;
          userRole = profiles.role;
        } else {
          // If not found in profiles, try employees table
          const { data: employee, error: employeeError } = await supabase
            .from('employees')
            .select('*')
            .eq('id', data.user.id)
            .single();

          if (!employeeError && employee) {
            profilesData = employee;
            userRole = employee.role || 'employee';
          }
        }

        setLoading(false);

        if (!userRole) {
          console.error('No profile found for user');
          Alert.alert('Error', 'User profile not found. Please contact support.');
          return;
        }

        // Normalize role
        const normalizedRole = userRole.toLowerCase().trim();

        // Redirect based on role
        if (normalizedRole === 'admin' || normalizedRole === 'admins') {
          router.replace('/(admin)/dashboard');
        } else {
          router.replace('/(employee)/dashboard');
        }
      } else {
        setLoading(false);
        Alert.alert('Error', 'Login successful but no user data returned');
      }
    } catch (err) {
      setLoading(false);
      console.error('Login error:', err);
      Alert.alert('Error', 'An unexpected error occurred: ' + err.message);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome Back</Text>
      <Text style={styles.subtitle}>Sign in to continue</Text>

      <TextInput
        style={styles.input}
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        placeholderTextColor="#999"
      />

      <TextInput
        style={styles.input}
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        placeholderTextColor="#999"
      />

      {/* Terms and Conditions Checkbox */}
      <View style={styles.termsContainer}>
        <TouchableOpacity
          style={styles.checkbox}
          onPress={() => setAgreedToTerms(!agreedToTerms)}
        >
          <View style={[styles.checkboxBox, agreedToTerms && styles.checkboxChecked]}>
            {agreedToTerms && <Text style={styles.checkmark}>✓</Text>}
          </View>
          <Text style={styles.termsText}>
            I agree to the{' '}
            <Text
              style={styles.termsLink}
              onPress={() => setShowEULA(true)}
            >
              Terms and Conditions
            </Text>
          </Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.button}
        onPress={handleLogin}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Sign In</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => router.push('/(auth)/signup')}
        style={styles.linkButton}
      >
        <Text style={styles.linkText}>
          Don't have an account? <Text style={styles.linkTextBold}>Sign Up</Text>
        </Text>
      </TouchableOpacity>

      {/* EULA Modal */}
      <Modal
        visible={showEULA}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowEULA(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Terms and Conditions</Text>
              <TouchableOpacity onPress={() => setShowEULA(false)}>
                <Text style={styles.closeButton}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalContent}>
              <Text style={styles.eulaText}>
                <Text style={styles.eulaHeading}>End User License Agreement (EULA){'\n\n'}</Text>

                <Text style={styles.eulaHeading}>1. Acceptance of Terms{'\n'}</Text>
                By accessing and using this application, you accept and agree to be bound by the terms and provisions of this agreement.{'\n\n'}

                <Text style={styles.eulaHeading}>2. Use License{'\n'}</Text>
                Permission is granted to temporarily use this application for personal, non-commercial transitory viewing only. This is the grant of a license, not a transfer of title.{'\n\n'}

                <Text style={styles.eulaHeading}>3. User Account{'\n'}</Text>
                You are responsible for maintaining the confidentiality of your account and password. You agree to accept responsibility for all activities that occur under your account.{'\n\n'}

                <Text style={styles.eulaHeading}>4. Privacy Policy{'\n'}</Text>
                We respect your privacy. Your personal information will be collected and used in accordance with our Privacy Policy. We will not share your information with third parties without your consent.{'\n\n'}

                <Text style={styles.eulaHeading}>5. Prohibited Uses{'\n'}</Text>
                You may not use this application:{'\n'}
                • For any unlawful purpose{'\n'}
                • To violate any laws or regulations{'\n'}
                • To harm, threaten, or harass others{'\n'}
                • To transmit any harmful code or malware{'\n\n'}

                <Text style={styles.eulaHeading}>6. Disclaimer{'\n'}</Text>
                This application is provided "as is" without any representations or warranties. We do not warrant that the application will be uninterrupted or error-free.{'\n\n'}

                <Text style={styles.eulaHeading}>7. Limitation of Liability{'\n'}</Text>
                In no event shall we be liable for any damages arising out of the use or inability to use this application.{'\n\n'}

                <Text style={styles.eulaHeading}>8. Changes to Terms{'\n'}</Text>
                We reserve the right to modify these terms at any time. Continued use of the application after changes constitutes acceptance of the new terms.{'\n\n'}

                <Text style={styles.eulaHeading}>9. Termination{'\n'}</Text>
                We may terminate or suspend your account immediately, without prior notice, for any breach of these Terms.{'\n\n'}

                <Text style={styles.eulaHeading}>10. Contact Information{'\n'}</Text>
                If you have any questions about these Terms, please contact us through the application support.{'\n\n'}

                Last updated: January 8, 2026
              </Text>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.acceptButton}
                onPress={() => {
                  setAgreedToTerms(true);
                  setShowEULA(false);
                }}
              >
                <Text style={styles.acceptButtonText}>Accept</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.declineButton}
                onPress={() => setShowEULA(false)}
              >
                <Text style={styles.declineButtonText}>Close</Text>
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
    padding: 20,
    justifyContent: 'center',
    backgroundColor: '#f5f5f5',
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333',
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 30,
  },
  input: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  linkButton: {
    marginTop: 20,
    alignItems: 'center',
  },
  linkText: {
    color: '#666',
    fontSize: 14,
  },
  linkTextBold: {
    color: '#007AFF',
    fontWeight: '600',
  },
  termsContainer: {
    marginTop: 10,
    marginBottom: 10,
  },
  checkbox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkboxBox: {
    width: 24,
    height: 24,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#ddd',
    backgroundColor: '#fff',
    marginRight: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  checkmark: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  termsText: {
    fontSize: 14,
    color: '#666',
    flex: 1,
  },
  termsLink: {
    color: '#007AFF',
    textDecorationLine: 'underline',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    backgroundColor: '#fff',
    borderRadius: 15,
    width: '100%',
    maxHeight: '80%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  closeButton: {
    fontSize: 28,
    color: '#999',
    fontWeight: '300',
  },
  modalContent: {
    padding: 20,
  },
  eulaText: {
    fontSize: 14,
    color: '#333',
    lineHeight: 22,
  },
  eulaHeading: {
    fontWeight: 'bold',
    fontSize: 15,
    color: '#007AFF',
  },
  modalFooter: {
    flexDirection: 'row',
    padding: 15,
    borderTopWidth: 1,
    borderTopColor: '#eee',
    gap: 10,
  },
  acceptButton: {
    flex: 1,
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  acceptButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  declineButton: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  declineButtonText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '600',
  },
});