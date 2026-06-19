import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useApolloClient } from '@apollo/client';
import { User } from '../types';
import { ME_QUERY, REGISTER_MUTATION, LOGIN_MUTATION, LOGOUT_MUTATION } from '../graphql/queries';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string, email?: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (data: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const client = useApolloClient();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      checkAuth();
    } else {
      setIsLoading(false);
    }
  }, []);

  const checkAuth = async () => {
    try {
      const result = await client.query({ query: ME_QUERY, fetchPolicy: 'network-only' });
      if (result.data?.me) {
        setUser(result.data.me);
      } else {
        localStorage.removeItem('token');
      }
    } catch (error) {
      localStorage.removeItem('token');
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (username: string, password: string) => {
    const result = await client.mutate({
      mutation: LOGIN_MUTATION,
      variables: { username, password },
    });
    const { token, user } = result.data.login;
    localStorage.setItem('token', token);
    setUser(user);
    client.resetStore();
  };

  const register = async (username: string, password: string, email?: string) => {
    const result = await client.mutate({
      mutation: REGISTER_MUTATION,
      variables: { username, password, email },
    });
    const { token, user } = result.data.register;
    localStorage.setItem('token', token);
    setUser(user);
    client.resetStore();
  };

  const logout = async () => {
    try {
      await client.mutate({ mutation: LOGOUT_MUTATION });
    } catch {}
    localStorage.removeItem('token');
    setUser(null);
    client.resetStore();
  };

  const updateUser = (data: Partial<User>) => {
    if (user) {
      setUser({ ...user, ...data });
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
