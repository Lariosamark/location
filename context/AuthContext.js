import React, { createContext, useState, useEffect, useContext } from 'react';
import { supabase } from '../lib/supabase';

const AuthContext = createContext({});

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [profiles, setProfiles] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check active session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfiles(session.user);
      } else {
        setLoading(false);
      }
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfiles(session.user);
      } else {
        setProfiles(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchProfiles = async (authUser) => {
    try {
      console.log('Fetching profiles for user:', authUser.id);

      // Use maybeSingle() instead of single() to avoid throwing on no rows
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, full_name, role, company, branch, created_at')
        .eq('id', authUser.id)
        .maybeSingle();

      if (error) {
        console.error('Error fetching from profiles:', error);
        throw error;
      }

      if (data) {
        console.log('Profile found:', data);
        setProfiles(data);
      } else {
        // No profile found, use auth metadata as fallback
        console.log('No profile found, using auth metadata');
        const profilesData = {
          id: authUser.id,
          email: authUser.email,
          full_name: authUser.user_metadata?.full_name || '',
          role: authUser.user_metadata?.role || 'employee',
          company: authUser.user_metadata?.company || '',
          branch: authUser.user_metadata?.branch || '',
        };
        setProfiles(profilesData);
      }

    } catch (error) {
      console.error('Error in fetchProfiles:', error);

      // Last resort: use auth metadata
      setProfiles({
        id: authUser.id,
        email: authUser.email,
        full_name: authUser.user_metadata?.full_name || '',
        role: authUser.user_metadata?.role || 'employee',
        company: authUser.user_metadata?.company || '',
        branch: authUser.user_metadata?.branch || '',
      });
    } finally {
      setLoading(false);
    }
  };

  const signUp = async (email, password, fullName, role = 'employee', company = '', branch = '') => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role: role,
            company: company,
            branch: branch,
          },
        },
      });
      return { data, error };
    } catch (error) {
      console.error('SignUp error:', error);
      return { data: null, error };
    }
  };

  const signIn = async (email, password) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      return { data, error };
    } catch (error) {
      console.error('SignIn error:', error);
      return { data: null, error };
    }
  };

  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (!error) {
        setUser(null);
        setProfiles(null);
      }
      return { error };
    } catch (error) {
      console.error('SignOut error:', error);
      return { error };
    }
  };

  const refreshProfiles = async () => {
    if (user) {
      await fetchProfiles(user);
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      profiles,
      loading,
      signUp,
      signIn,
      signOut,
      refreshProfiles
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);