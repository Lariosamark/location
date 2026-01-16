import React, { useEffect, useState } from 'react'
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Alert,
  Switch,
} from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { supabase } from '@/lib/supabase'
import { Feather } from '@expo/vector-icons'

export default function AdminWalkieTalkie() {
  const [user, setUser] = useState(null)
  const [channels, setChannels] = useState([])
  const [loading, setLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [channelForm, setChannelForm] = useState({
    name: '',
    description: '',
    password: '',
    hasPassword: false,
    max_participants: '50',
  })
  const [creating, setCreating] = useState(false)
  const navigation = useNavigation()

  useEffect(() => {
    checkUser()
  }, [])

  useEffect(() => {
    // Refresh channels when screen comes into focus
    const unsubscribe = navigation.addListener('focus', () => {
      if (user) {
        loadChannels()
      }
    })

    return unsubscribe
  }, [navigation, user])

  const checkUser = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        navigation.navigate('Login')
        return
      }

      const { data: profiles, error } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()

      if (error) throw error

      if (profiles?.role !== 'admin') {
        navigation.navigate('EmployeeDashboard')
        return
      }

      setUser(user)
      await loadChannels()
      setLoading(false)
    } catch (error) {
      console.error('Error checking user:', error)
      setLoading(false)
    }
  }

  const loadChannels = async () => {
    try {
      const { data: channelsData, error } = await supabase
        .from('walkie_talkie_channels')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error

      if (channelsData) {
        const channelsWithCount = await Promise.all(
          channelsData.map(async (channel) => {
            const { count } = await supabase
              .from('channel_participants')
              .select('*', { count: 'exact', head: true })
              .eq('channel_id', channel.id)
              .eq('is_active', true)

            return {
              ...channel,
              participant_count: count || 0,
            }
          })
        )

        setChannels(channelsWithCount)
      }
    } catch (error) {
      console.error('Error loading channels:', error)
      Alert.alert('Error', 'Failed to load channels')
    }
  }

  const handleCreateChannel = async () => {
    if (!channelForm.name.trim()) {
      Alert.alert('Error', 'Please enter a channel name')
      return
    }

    if (!channelForm.description.trim()) {
      Alert.alert('Error', 'Please enter a channel description')
      return
    }

    if (channelForm.hasPassword && !channelForm.password.trim()) {
      Alert.alert('Error', 'Please enter a password or disable password protection')
      return
    }

    setCreating(true)

    try {
      const { error } = await supabase
        .from('walkie_talkie_channels')
        .insert({
          name: channelForm.name,
          description: channelForm.description,
          password: channelForm.hasPassword ? channelForm.password : null,
          max_participants: parseInt(channelForm.max_participants) || 50,
          created_by: user.id,
        })

      if (error) throw error

      setShowCreateModal(false)
      setChannelForm({
        name: '',
        description: '',
        password: '',
        hasPassword: false,
        max_participants: '50',
      })
      await loadChannels()
      Alert.alert('Success', 'Channel created successfully')
    } catch (error) {
      console.error('Error creating channel:', error)
      Alert.alert('Error', 'Failed to create channel')
    } finally {
      setCreating(false)
    }
  }

  const toggleChannelStatus = async (channelId, currentStatus) => {
    try {
      const { error } = await supabase
        .from('walkie_talkie_channels')
        .update({ is_active: !currentStatus })
        .eq('id', channelId)

      if (error) throw error

      await loadChannels()
      Alert.alert('Success', `Channel ${!currentStatus ? 'activated' : 'deactivated'}`)
    } catch (error) {
      console.error('Error toggling channel status:', error)
      Alert.alert('Error', 'Failed to update channel status')
    }
  }

  const deleteChannel = async (channelId) => {
    Alert.alert(
      'Delete Channel',
      'Are you sure you want to delete this channel? This action cannot be undone.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase
                .from('walkie_talkie_channels')
                .delete()
                .eq('id', channelId)

              if (error) throw error

              await loadChannels()
              Alert.alert('Success', 'Channel deleted successfully')
            } catch (error) {
              console.error('Error deleting channel:', error)
              Alert.alert('Error', 'Failed to delete channel')
            }
          },
        },
      ]
    )
  }

  const joinChannel = async (channel) => {
    try {
      // Check if channel is full
      if (channel.participant_count >= channel.max_participants) {
        Alert.alert('Channel Full', 'This channel has reached its maximum capacity.')
        return
      }

      // First, try to update existing record
      const { data: updateData, error: updateError } = await supabase
        .from('channel_participants')
        .update({ is_active: true })
        .eq('channel_id', channel.id)
        .eq('user_id', user.id)
        .select()

      // If no rows were updated, insert a new record
      if (!updateError && (!updateData || updateData.length === 0)) {
        const { error: insertError } = await supabase
          .from('channel_participants')
          .insert({
            channel_id: channel.id,
            user_id: user.id,
            is_active: true,
          })

        if (insertError) {
          // If insert fails due to duplicate (race condition), try update again
          if (insertError.code === '23505') {
            const { error: retryError } = await supabase
              .from('channel_participants')
              .update({ is_active: true })
              .eq('channel_id', channel.id)
              .eq('user_id', user.id)

            if (retryError) throw retryError
          } else {
            throw insertError
          }
        }
      } else if (updateError) {
        throw updateError
      }

      // Navigate to channel
      navigation.navigate('WalkieTalkieChannel', { channelId: channel.id })
    } catch (error) {
      console.error('Error joining channel:', error)
      Alert.alert('Error', 'Failed to join channel')
    }
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#9333ea" />
        <Text style={styles.loadingText}>Loading channels...</Text>
      </View>
    )
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Feather name="arrow-left" size={24} color="#1f2937" />
          </TouchableOpacity>

          <View style={styles.headerTitleContainer}>
            <View style={styles.iconContainer}>
              <Feather name="radio" size={24} color="#ffffff" />
            </View>
            <View>
              <Text style={styles.headerTitle}>Walkie Talkie - Admin</Text>
              <Text style={styles.headerSubtitle}>Manage channels</Text>
            </View>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header Section */}
        <View style={styles.topSection}>
          <Text style={styles.sectionTitle}>
            All Channels ({channels.length})
          </Text>
          <TouchableOpacity
            onPress={() => setShowCreateModal(true)}
            style={styles.createButton}
          >
            <Feather name="plus" size={20} color="#ffffff" />
            <Text style={styles.createButtonText}>Create</Text>
          </TouchableOpacity>
        </View>

        {/* Channels List */}
        {channels.map((channel) => (
          <View key={channel.id} style={styles.channelCard}>
            <View
              style={[
                styles.channelHeader,
                { backgroundColor: channel.is_active ? '#22c55e' : '#9ca3af' }
              ]}
            />

            <View style={styles.channelContent}>
              <View style={styles.channelInfo}>
                <View style={styles.channelTitleRow}>
                  <Text style={styles.channelName} numberOfLines={1}>
                    {channel.name}
                  </Text>
                  {channel.password && (
                    <Feather name="lock" size={18} color="#d97706" />
                  )}
                </View>
                <Text style={styles.channelDescription} numberOfLines={2}>
                  {channel.description}
                </Text>
              </View>

              <View style={styles.channelMeta}>
                <View style={styles.participantCount}>
                  <Feather name="users" size={16} color="#6b7280" />
                  <Text style={styles.metaText}>
                    {channel.participant_count} / {channel.max_participants}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    channel.is_active ? styles.statusBadgeActive : styles.statusBadgeInactive
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      channel.is_active ? styles.statusTextActive : styles.statusTextInactive
                    ]}
                  >
                    {channel.is_active ? 'Active' : 'Inactive'}
                  </Text>
                </View>
              </View>

              {/* Action Buttons */}
              <View style={styles.actionButtons}>
                <TouchableOpacity
                  onPress={() => joinChannel(channel)}
                  style={[
                    styles.joinButton,
                    (!channel.is_active || channel.participant_count >= channel.max_participants) && styles.joinButtonDisabled
                  ]}
                  disabled={!channel.is_active || channel.participant_count >= channel.max_participants}
                >
                  <Text style={styles.joinButtonText}>
                    {!channel.is_active
                      ? 'Inactive'
                      : channel.participant_count >= channel.max_participants
                        ? 'Full'
                        : 'Join'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => toggleChannelStatus(channel.id, channel.is_active)}
                  style={styles.toggleButton}
                >
                  <Text style={styles.toggleButtonText}>
                    {channel.is_active ? 'Deactivate' : 'Activate'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => deleteChannel(channel.id)}
                  style={styles.deleteButton}
                >
                  <Feather name="trash-2" size={18} color="#ffffff" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ))}

        {channels.length === 0 && (
          <View style={styles.emptyState}>
            <Feather name="radio" size={48} color="#d1d5db" />
            <Text style={styles.emptyTitle}>No channels available</Text>
            <Text style={styles.emptyDescription}>
              Create your first channel to get started
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Create Channel Modal */}
      <Modal
        visible={showCreateModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCreateModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create New Channel</Text>
              <TouchableOpacity
                onPress={() => setShowCreateModal(false)}
              >
                <Feather name="x" size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll}>
              <View style={styles.formGroup}>
                <Text style={styles.label}>Channel Name *</Text>
                <TextInput
                  style={styles.input}
                  value={channelForm.name}
                  onChangeText={(text) => setChannelForm({ ...channelForm, name: text })}
                  placeholder="Enter channel name"
                  placeholderTextColor="#9ca3af"
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Description *</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={channelForm.description}
                  onChangeText={(text) => setChannelForm({ ...channelForm, description: text })}
                  placeholder="Enter channel description"
                  placeholderTextColor="#9ca3af"
                  multiline
                  numberOfLines={3}
                />
              </View>

              <View style={styles.formGroup}>
                <View style={styles.switchRow}>
                  <Text style={styles.label}>Password Protection</Text>
                  <Switch
                    value={channelForm.hasPassword}
                    onValueChange={(value) => setChannelForm({ ...channelForm, hasPassword: value })}
                    trackColor={{ false: '#d1d5db', true: '#9333ea' }}
                    thumbColor={channelForm.hasPassword ? '#ffffff' : '#f3f4f6'}
                  />
                </View>
              </View>

              {channelForm.hasPassword && (
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Password *</Text>
                  <TextInput
                    style={styles.input}
                    value={channelForm.password}
                    onChangeText={(text) => setChannelForm({ ...channelForm, password: text })}
                    placeholder="Enter password"
                    placeholderTextColor="#9ca3af"
                    secureTextEntry
                  />
                </View>
              )}

              <View style={styles.formGroup}>
                <Text style={styles.label}>Max Participants</Text>
                <TextInput
                  style={styles.input}
                  value={channelForm.max_participants}
                  onChangeText={(text) => setChannelForm({ ...channelForm, max_participants: text })}
                  placeholder="50"
                  placeholderTextColor="#9ca3af"
                  keyboardType="number-pad"
                />
              </View>
            </ScrollView>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                onPress={() => setShowCreateModal(false)}
                style={styles.cancelButton}
                disabled={creating}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleCreateChannel}
                style={styles.confirmButton}
                disabled={creating}
              >
                {creating ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.confirmButtonText}>Create Channel</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#6b7280',
  },
  header: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  headerTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#9333ea',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1f2937',
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 2,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  topSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#9333ea',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  createButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
  },
  channelCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    marginBottom: 16,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  channelHeader: {
    height: 4,
  },
  channelContent: {
    padding: 16,
  },
  channelInfo: {
    marginBottom: 12,
  },
  channelTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  channelName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
    flex: 1,
    marginRight: 8,
  },
  channelDescription: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
  },
  channelMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  participantCount: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaText: {
    fontSize: 14,
    color: '#6b7280',
    marginLeft: 6,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeActive: {
    backgroundColor: '#dcfce7',
  },
  statusBadgeInactive: {
    backgroundColor: '#f3f4f6',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  statusTextActive: {
    color: '#166534',
  },
  statusTextInactive: {
    color: '#374151',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  joinButton: {
    flex: 1,
    backgroundColor: '#9333ea',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  joinButtonDisabled: {
    backgroundColor: '#9ca3af',
  },
  joinButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  toggleButton: {
    flex: 1,
    backgroundColor: '#e5e7eb',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  toggleButtonText: {
    color: '#374151',
    fontSize: 14,
    fontWeight: '600',
  },
  deleteButton: {
    backgroundColor: '#dc2626',
    paddingHorizontal: 14,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    backgroundColor: '#ffffff',
    borderRadius: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginTop: 16,
  },
  emptyDescription: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
    paddingBottom: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1f2937',
  },
  modalScroll: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  formGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#1f2937',
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    paddingVertical: 14,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
  },
  confirmButton: {
    flex: 1,
    backgroundColor: '#9333ea',
    paddingVertical: 14,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
})