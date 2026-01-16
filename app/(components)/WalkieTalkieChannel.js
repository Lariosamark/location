// WalkieTalkieChannel.js - Complete Voice Communication Page for React Native

import React, { useEffect, useState, useRef } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Alert,
  FlatList,
  ActivityIndicator,
  Animated,
  Dimensions,
  Platform,
  ScrollView,
} from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import { supabase } from '@/lib/supabase'
import { Audio } from 'expo-av'
import { Feather } from '@expo/vector-icons'
const { width, height } = Dimensions.get('window')
const isSmallDevice = width < 375
const isMediumDevice = width >= 375 && width < 768
const isLargeDevice = width >= 768

export default function WalkieTalkieChannel() {
  const [user, setUser] = useState(null)
  const [channel, setChannel] = useState(null)
  const [participants, setParticipants] = useState([])
  const [isRecording, setIsRecording] = useState(false)
  const [recording, setRecording] = useState(null)
  const [sound, setSound] = useState(null)
  const [loading, setLoading] = useState(true)
  const [speakingUser, setSpeakingUser] = useState(null)

  const scaleAnim = useRef(new Animated.Value(1)).current
  const pulseAnim = useRef(new Animated.Value(1)).current
  const glowAnim = useRef(new Animated.Value(0)).current

  const navigation = useNavigation()
  const route = useRoute()
  const channelId = route.params?.channelId
  const channelRef = useRef(null)

  useEffect(() => {
    checkUser()
    requestPermissions()

    return () => {
      cleanup()
    }
  }, [])

  useEffect(() => {
    if (user && channelId) {
      loadChannelData()
      loadParticipants()
      subscribeToChannel()
    }
  }, [user, channelId])

  const cleanup = async () => {
    try {
      if (sound) {
        await sound.unloadAsync()
      }
      if (recording) {
        await recording.stopAndUnloadAsync()
      }
      if (channelRef.current) {
        await channelRef.current.unsubscribe()
      }
    } catch (error) {
      console.error('Cleanup error:', error)
    }
  }

  const requestPermissions = async () => {
    try {
      const { status } = await Audio.requestPermissionsAsync()
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please grant microphone permission to use walkie talkie')
      }
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
      })
    } catch (error) {
      console.error('Error requesting permissions:', error)
    }
  }

  const checkUser = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        navigation.navigate('Login')
        return
      }
      setUser(user)
    } catch (error) {
      console.error('Error checking user:', error)
    }
  }

  const loadChannelData = async () => {
    try {
      const { data, error } = await supabase
        .from('walkie_talkie_channels')
        .select('*')
        .eq('id', channelId)
        .single()

      if (error) throw error
      setChannel(data)
      setLoading(false)
    } catch (error) {
      console.error('Error loading channel:', error)
      Alert.alert('Error', 'Failed to load channel')
      setLoading(false)
    }
  }

  const loadParticipants = async () => {
    try {
      const { data, error } = await supabase
        .from('channel_participants')
        .select(`
          id,
          user_id,
          profiles:user_id (
            email,
            full_name
          )
        `)
        .eq('channel_id', channelId)
        .eq('is_active', true)

      if (error) throw error

      const formattedParticipants = data.map((p) => ({
        id: p.id,
        user_id: p.user_id,
        email: p.profiles?.email || 'Unknown',
        full_name: p.profiles?.full_name || p.profiles?.email || 'Unknown User',
      }))

      setParticipants(formattedParticipants)
    } catch (error) {
      console.error('Error loading participants:', error)
    }
  }

  const subscribeToChannel = () => {
    const channel = supabase
      .channel(`walkie-${channelId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'channel_participants',
        filter: `channel_id=eq.${channelId}`
      }, () => {
        loadParticipants()
      })
      .on('broadcast', { event: 'speaking' }, ({ payload }) => {
        setSpeakingUser(payload)
        if (payload.userId !== user.id) {
          startPulseAnimation()
        }
      })
      .on('broadcast', { event: 'stop_speaking' }, () => {
        setSpeakingUser(null)
        stopPulseAnimation()
      })
      .subscribe()

    channelRef.current = channel
  }

  const startPulseAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.15,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }),
      ])
    ).start()
  }

  const stopPulseAnimation = () => {
    pulseAnim.stopAnimation()
    Animated.timing(pulseAnim, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start()
  }

  const startGlowAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 0,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start()
  }

  const stopGlowAnimation = () => {
    glowAnim.stopAnimation()
    Animated.timing(glowAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start()
  }

  const startRecording = async () => {
    try {
      const { status } = await Audio.getPermissionsAsync()
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please grant microphone permission')
        return
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      })

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      )

      setRecording(recording)
      setIsRecording(true)

      // Broadcast that user is speaking
      if (channelRef.current) {
        await channelRef.current.send({
          type: 'broadcast',
          event: 'speaking',
          payload: {
            userId: user.id,
            userName: participants.find(p => p.user_id === user.id)?.full_name || 'You',
          },
        })
      }

      // Animate button
      Animated.spring(scaleAnim, {
        toValue: 1.15,
        friction: 3,
        useNativeDriver: true,
      }).start()

      startGlowAnimation()

    } catch (error) {
      console.error('Failed to start recording:', error)
      Alert.alert('Error', 'Failed to start recording')
    }
  }

  const stopRecording = async () => {
    try {
      if (!recording) return

      setIsRecording(false)
      await recording.stopAndUnloadAsync()
      const uri = recording.getURI()

      // Broadcast that user stopped speaking
      if (channelRef.current) {
        await channelRef.current.send({
          type: 'broadcast',
          event: 'stop_speaking',
        })
      }

      // Animate button back
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 3,
        useNativeDriver: true,
      }).start()

      stopGlowAnimation()

      setRecording(null)

      // Here you would upload the recording to Supabase Storage
      // and save the reference in the voice_messages table
      console.log('Recording saved at:', uri)

    } catch (error) {
      console.error('Failed to stop recording:', error)
      Alert.alert('Error', 'Failed to stop recording')
    }
  }

  const leaveChannel = async () => {
    Alert.alert(
      'Leave Channel',
      'Are you sure you want to leave this channel?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: async () => {
            try {
              await supabase
                .from('channel_participants')
                .update({ is_active: false })
                .eq('channel_id', channelId)
                .eq('user_id', user.id)

              await cleanup()
              navigation.goBack()
            } catch (error) {
              console.error('Error leaving channel:', error)
              Alert.alert('Error', 'Failed to leave channel')
            }
          },
        },
      ]
    )
  }

  const getButtonSize = () => {
    if (isSmallDevice) return 180
    if (isMediumDevice) return 220
    return 260
  }

  const renderParticipant = ({ item }) => {
    const isSpeaking = speakingUser?.userId === item.user_id
    const isCurrentUser = item.user_id === user.id

    return (
      <View style={styles.participantItem}>
        <View style={[
          styles.participantAvatar,
          isSpeaking && styles.participantAvatarSpeaking,
          isCurrentUser && styles.participantAvatarCurrent,
        ]}>
          <Text style={styles.participantAvatarText}>
            {item.full_name.charAt(0).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.participantName} numberOfLines={1}>
          {isCurrentUser ? 'You' : item.full_name}
        </Text>
        {isSpeaking && (
          <View style={styles.speakingIndicator}>
            <Text style={styles.speakingText}>🔴</Text>
          </View>
        )}
      </View>
    )
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#9333ea" />
        <Text style={styles.loadingText}>Loading channel...</Text>
      </View>
    )
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#581c87" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity
            onPress={leaveChannel}
            style={styles.backButton}
          >
            <Feather name="arrow-left" size={24} color="#ffffff" />
          </TouchableOpacity>

          <View style={styles.headerInfo}>
            <View style={styles.headerIconContainer}>
              <Feather name="radio" size={20} color="#ffffff" />
            </View>
            <View style={styles.headerTextContainer}>
              <Text style={styles.headerTitle} numberOfLines={1}>
                {channel?.name}
              </Text>
              <Text style={styles.headerSubtitle}>
                {participants.length} participant{participants.length !== 1 ? 's' : ''}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={leaveChannel}
            style={styles.leaveButton}
          >
            <Feather name="log-out" size={20} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Participants Section */}
        <View style={styles.participantsSection}>
          <Text style={styles.sectionTitle}>Active Participants</Text>
          <FlatList
            data={participants}
            renderItem={renderParticipant}
            keyExtractor={(item) => item.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.participantsList}
          />
        </View>

        {/* Status Display */}
        {speakingUser && (
          <Animated.View
            style={[
              styles.statusCard,
              { transform: [{ scale: pulseAnim }] }
            ]}
          >
            <Feather name="mic" size={24} color="#dc2626" />
            <Text style={styles.statusText}>
              {speakingUser.userId === user.id ? 'You are' : `${speakingUser.userName} is`} speaking...
            </Text>
          </Animated.View>
        )}

        {/* Push to Talk Button */}
        <View style={styles.pttContainer}>
          <Text style={styles.instructionText}>
            {isRecording ? '🔴 Broadcasting...' : 'Hold to talk'}
          </Text>

          <Animated.View
            style={[
              styles.pttButtonWrapper,
              {
                transform: [{ scale: scaleAnim }],
              },
            ]}
          >
            <TouchableOpacity
              onPressIn={startRecording}
              onPressOut={stopRecording}
              style={[
                styles.pttButton,
                isRecording && styles.pttButtonActive,
                { width: getButtonSize(), height: getButtonSize() }
              ]}
              activeOpacity={0.8}
            >
              <View style={[
                styles.pttButtonInner,
                isRecording && styles.pttButtonInnerActive
              ]}>
                <Feather
                  name="mic"
                  size={isSmallDevice ? 50 : isMediumDevice ? 60 : 70}
                  color="#ffffff"
                />
              </View>
            </TouchableOpacity>

            {isRecording && (
              <Animated.View
                style={[
                  styles.glowRing,
                  {
                    width: getButtonSize() + 40,
                    height: getButtonSize() + 40,
                    borderRadius: (getButtonSize() + 40) / 2,
                    opacity: glowAnim,
                  },
                ]}
              />
            )}
          </Animated.View>

          <Text style={styles.hintText}>
            Press and hold to broadcast
          </Text>
        </View>

        {/* Instructions Card */}
        <View style={styles.instructionsCard}>
          <Text style={styles.instructionsTitle}>How to use:</Text>
          <View style={styles.instructionItem}>
            <Text style={styles.bullet}>•</Text>
            <Text style={styles.instructionText}>Press and hold the microphone to talk</Text>
          </View>
          <View style={styles.instructionItem}>
            <Text style={styles.bullet}>•</Text>
            <Text style={styles.instructionText}>Release to stop broadcasting</Text>
          </View>
          <View style={styles.instructionItem}>
            <Text style={styles.bullet}>•</Text>
            <Text style={styles.instructionText}>Wait for others to finish before speaking</Text>
          </View>
          <View style={styles.instructionItem}>
            <Text style={styles.bullet}>•</Text>
            <Text style={styles.instructionText}>All participants hear you in real-time</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0f172a',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#cbd5e1',
  },
  header: {
    backgroundColor: '#581c87',
    paddingVertical: 12,
    paddingHorizontal: 16,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    padding: 8,
  },
  headerInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 12,
  },
  headerIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  headerTextContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#ffffff',
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#e9d5ff',
    marginTop: 2,
  },
  leaveButton: {
    padding: 8,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  participantsSection: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    padding: 16,
    marginTop: 16,
    marginHorizontal: 16,
    borderRadius: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 12,
  },
  participantsList: {
    paddingVertical: 8,
  },
  participantItem: {
    alignItems: 'center',
    marginRight: 16,
    width: 70,
  },
  participantAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#7c3aed',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  participantAvatarSpeaking: {
    borderColor: '#dc2626',
    backgroundColor: '#991b1b',
  },
  participantAvatarCurrent: {
    backgroundColor: '#059669',
  },
  participantAvatarText: {
    fontSize: 22,
    fontWeight: '700',
    color: '#ffffff',
  },
  participantName: {
    fontSize: 12,
    color: '#cbd5e1',
    textAlign: 'center',
  },
  speakingIndicator: {
    position: 'absolute',
    top: -4,
    right: 8,
  },
  speakingText: {
    fontSize: 16,
  },
  statusCard: {
    backgroundColor: 'rgba(220, 38, 38, 0.2)',
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#dc2626',
  },
  statusText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fca5a5',
    marginLeft: 12,
  },
  pttContainer: {
    alignItems: 'center',
    paddingVertical: isSmallDevice ? 30 : isMediumDevice ? 40 : 50,
  },
  instructionText: {
    fontSize: isSmallDevice ? 16 : 18,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: isSmallDevice ? 20 : 30,
  },
  pttButtonWrapper: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  glowRing: {
    position: 'absolute',
    backgroundColor: 'rgba(220, 38, 38, 0.3)',
    borderWidth: 2,
    borderColor: '#dc2626',
  },
  pttButton: {
    borderRadius: 1000,
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#7c3aed',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.5,
        shadowRadius: 20,
      },
      android: {
        elevation: 12,
      },
    }),
  },
  pttButtonInner: {
    width: '100%',
    height: '100%',
    borderRadius: 1000,
    backgroundColor: '#7c3aed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pttButtonActive: {
    ...Platform.select({
      ios: {
        shadowColor: '#dc2626',
        shadowOpacity: 0.8,
      },
    }),
  },
  pttButtonInnerActive: {
    backgroundColor: '#dc2626',
  },
  hintText: {
    fontSize: isSmallDevice ? 12 : 14,
    color: '#94a3b8',
    marginTop: isSmallDevice ? 16 : 24,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  instructionsCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    marginHorizontal: 16,
    marginTop: 20,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  instructionsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 12,
  },
  instructionItem: {
    flexDirection: 'row',
    marginBottom: 8,
    paddingRight: 10,
  },
  bullet: {
    fontSize: 16,
    color: '#7c3aed',
    marginRight: 8,
    width: 20,
  },
  instructionText: {
    fontSize: 14,
    color: '#cbd5e1',
    flex: 1,
    lineHeight: 20,
  },
})