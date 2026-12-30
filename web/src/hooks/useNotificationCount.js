import { useState, useEffect } from 'react';
import stripeService from '../services/stripeService';

export const useNotificationCount = () => {
    const [pendingApprovals, setPendingApprovals] = useState(0);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const fetchNotificationCounts = async () => {
        try {
            setLoading(true);
            setError(null);
            
            // Get user role to determine what notifications to fetch
            const user = JSON.parse(localStorage.getItem('user') || '{}');
            
            if (user.role === 'sub_admin' || user.role === 'subAdmin') {
                try {
                    const response = await stripeService.getPendingApprovals();
                    setPendingApprovals(response.count || 0);
                } catch (err) {
                    console.error('Error fetching pending approvals:', err);
                    setPendingApprovals(0);
                }
            }
            
        } catch (err) {
            console.error('Error fetching notification counts:', err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchNotificationCounts();
        
        // Set up polling to refresh counts every 30 seconds
        const interval = setInterval(fetchNotificationCounts, 30000);
        
        return () => clearInterval(interval);
    }, []);

    const refreshCounts = () => {
        fetchNotificationCounts();
    };

    return {
        pendingApprovals,
        loading,
        error,
        refreshCounts,
        totalNotifications: pendingApprovals,
    };
}; 