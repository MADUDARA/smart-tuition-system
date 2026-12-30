// Name validation: allows letters, spaces, and dots
export const validateName = (name) => {
    const nameRegex = /^[a-zA-Z\s.]+$/;
    return nameRegex.test(name);
};

// Gmail validation
export const validateGmail = (email) => {
    const gmailRegex = /^[a-zA-Z0-9._%+-]+@gmail\.com$/;
    return gmailRegex.test(email);
};

// Sri Lankan phone validation
export const validatePhone = (phone) => {
    // Remove any spaces, dashes, or special characters
    const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
    
    // Sri Lankan phone number patterns:
    // Mobile: 07XXXXXXXX (10 digits starting with 07)
    // Landline: 0XXXXXXXXX (10 digits starting with 0)
    // International: +94XXXXXXXXX (12 digits starting with +94)
    
    const mobilePattern = /^07[0-9]{8}$/; // Mobile numbers starting with 07
    const landlinePattern = /^0[1-9][0-9]{8}$/; // Landline numbers starting with 0
    const internationalPattern = /^\+94[0-9]{9}$/; // International format
    
    return mobilePattern.test(cleanPhone) || 
           landlinePattern.test(cleanPhone) || 
           internationalPattern.test(cleanPhone);
};

// Format Sri Lankan phone number for display
export const formatPhoneNumber = (phone) => {
    // Remove any spaces, dashes, or special characters
    const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
    
    // If it's already in international format, return as is
    if (cleanPhone.startsWith('+94')) {
        return cleanPhone;
    }
    
    // If it starts with 0, format as local number
    if (cleanPhone.startsWith('0')) {
        // Format as XXX-XXX-XXXX
        return cleanPhone.replace(/(\d{3})(\d{3})(\d{4})/, '$1-$2-$3');
    }
    
    return cleanPhone;
};

// Convert local number to international format
export const toInternationalFormat = (phone) => {
    const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
    
    // If already international format, return as is
    if (cleanPhone.startsWith('+94')) {
        return cleanPhone;
    }
    
    // If starts with 0, replace with +94
    if (cleanPhone.startsWith('0')) {
        return '+94' + cleanPhone.substring(1);
    }
    
    return cleanPhone;
}; 