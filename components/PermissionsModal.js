import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Platform,
  SafeAreaView,
  Dimensions,
} from 'react-native';

const { width } = Dimensions.get('window');

export default function PermissionsModal({ visible, onAccept, onDecline }) {
  const [agreedToLocation, setAgreedToLocation] = useState(false);
  const [agreedToCamera, setAgreedToCamera] = useState(false);

  const handleAccept = () => {
    if (!agreedToLocation || !agreedToCamera) {
      Alert.alert(
        'Permissions Required',
        'Please agree to both permissions to continue.'
      );
      return;
    }
    onAccept();
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      onRequestClose={onDecline}
    >
      <SafeAreaView style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Permissions Required</Text>
            <Text style={styles.modalSubtitle}>
              We need your permission to access:
            </Text>
          </View>

          {/* Content */}
          <View style={styles.modalContent}>
            {/* Location Permission */}
            <TouchableOpacity
              style={[
                styles.permissionCard,
                agreedToLocation && styles.permissionCardActive
              ]}
              onPress={() => setAgreedToLocation(!agreedToLocation)}
              activeOpacity={0.7}
            >
              <View style={styles.permissionLeft}>
                <Text style={styles.permissionIcon}>📍</Text>
                <View style={styles.permissionInfo}>
                  <Text style={styles.permissionTitle}>Location</Text>
                  <Text style={styles.permissionDesc}>Track attendance & verify work site</Text>
                </View>
              </View>
              <View style={[
                styles.checkbox,
                agreedToLocation && styles.checkboxActive
              ]}>
                {agreedToLocation && <Text style={styles.checkmark}>✓</Text>}
              </View>
            </TouchableOpacity>

            {/* Camera Permission */}
            <TouchableOpacity
              style={[
                styles.permissionCard,
                agreedToCamera && styles.permissionCardActive
              ]}
              onPress={() => setAgreedToCamera(!agreedToCamera)}
              activeOpacity={0.7}
            >
              <View style={styles.permissionLeft}>
                <Text style={styles.permissionIcon}>📷</Text>
                <View style={styles.permissionInfo}>
                  <Text style={styles.permissionTitle}>Camera</Text>
                  <Text style={styles.permissionDesc}>Capture photos for attendance</Text>
                </View>
              </View>
              <View style={[
                styles.checkbox,
                agreedToCamera && styles.checkboxActive
              ]}>
                {agreedToCamera && <Text style={styles.checkmark}>✓</Text>}
              </View>
            </TouchableOpacity>

            {/* Privacy Note */}
            <View style={styles.privacyNote}>
              <Text style={styles.privacyIcon}>🔒</Text>
              <Text style={styles.privacyText}>
                Your data is encrypted and secure
              </Text>
            </View>
          </View>

          {/* Footer Buttons */}
          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={[
                styles.acceptButton,
                (!agreedToLocation || !agreedToCamera) && styles.buttonDisabled
              ]}
              onPress={handleAccept}
              activeOpacity={0.8}
              disabled={!agreedToLocation || !agreedToCamera}
            >
              <Text style={styles.acceptButtonText}>Continue</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.declineButton}
              onPress={onDecline}
              activeOpacity={0.8}
            >
              <Text style={styles.declineButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const isSmallScreen = width < 360;

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    backgroundColor: '#fff',
    borderRadius: 20,
    width: '100%',
    maxWidth: 400,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
      },
      android: {
        elevation: 10,
      },
    }),
  },
  modalHeader: {
    padding: isSmallScreen ? 20 : 25,
    backgroundColor: '#007AFF',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: isSmallScreen ? 22 : 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: isSmallScreen ? 13 : 14,
    color: '#fff',
    opacity: 0.9,
  },
  modalContent: {
    padding: isSmallScreen ? 20 : 25,
  },
  permissionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: isSmallScreen ? 16 : 18,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    marginBottom: 15,
    borderWidth: 2,
    borderColor: '#e0e0e0',
  },
  permissionCardActive: {
    backgroundColor: '#e3f2fd',
    borderColor: '#007AFF',
  },
  permissionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  permissionIcon: {
    fontSize: isSmallScreen ? 32 : 36,
    marginRight: 15,
  },
  permissionInfo: {
    flex: 1,
  },
  permissionTitle: {
    fontSize: isSmallScreen ? 16 : 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  permissionDesc: {
    fontSize: isSmallScreen ? 12 : 13,
    color: '#666',
    lineHeight: 18,
  },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#ddd',
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  checkmark: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  privacyNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f0f0f0',
    padding: 12,
    borderRadius: 10,
    marginTop: 10,
  },
  privacyIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  privacyText: {
    fontSize: isSmallScreen ? 12 : 13,
    color: '#666',
    fontWeight: '500',
  },
  modalFooter: {
    padding: isSmallScreen ? 20 : 25,
    backgroundColor: '#f8f9fa',
  },
  acceptButton: {
    backgroundColor: '#007AFF',
    padding: isSmallScreen ? 15 : 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#007AFF',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  buttonDisabled: {
    backgroundColor: '#ccc',
    ...Platform.select({
      ios: {
        shadowOpacity: 0,
      },
      android: {
        elevation: 0,
      },
    }),
  },
  acceptButtonText: {
    color: '#fff',
    fontSize: isSmallScreen ? 15 : 16,
    fontWeight: 'bold',
  },
  declineButton: {
    backgroundColor: 'transparent',
    padding: isSmallScreen ? 15 : 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  declineButtonText: {
    color: '#666',
    fontSize: isSmallScreen ? 15 : 16,
    fontWeight: '600',
  },
});