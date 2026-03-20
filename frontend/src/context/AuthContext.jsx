import React, { createContext, useContext, useState, useEffect } from 'react';
import { authAPI } from '../lib/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [admin, setAdmin] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        checkAuth();
    }, []);

    const checkAuth = async () => {
        const token = localStorage.getItem('pmrda_token');
        const savedAdmin = localStorage.getItem('pmrda_admin');
        
        if (token && savedAdmin) {
            try {
                await authAPI.getMe();
                setAdmin(JSON.parse(savedAdmin));
            } catch (error) {
                logout();
            }
        }
        setLoading(false);
    };

    const login = async (username, password) => {
        const response = await authAPI.login(username, password);
        const { access_token, admin_name } = response.data;
        
        localStorage.setItem('pmrda_token', access_token);
        localStorage.setItem('pmrda_admin', JSON.stringify({ name: admin_name }));
        setAdmin({ name: admin_name });
        
        return response.data;
    };

    const logout = () => {
        localStorage.removeItem('pmrda_token');
        localStorage.removeItem('pmrda_admin');
        setAdmin(null);
    };

    return (
        <AuthContext.Provider value={{ admin, login, logout, loading }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within AuthProvider');
    }
    return context;
};
