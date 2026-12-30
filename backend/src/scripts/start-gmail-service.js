const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const CREDENTIALS_PATH = path.join(__dirname, '../../config/gmail-config.json');
const TOKEN_PATH = path.join(__dirname, '../../config/token.json');

console.log('🚀 Gmail Integration Service Starter');
console.log('====================================');

// Check if credentials exist
if (!fs.existsSync(CREDENTIALS_PATH)) {
    console.error('❌ Gmail credentials not found!');
    console.log('\n📋 Please follow these steps:');
    console.log('1. Go to https://console.cloud.google.com/');
    console.log('2. Create a project and enable Gmail API');
    console.log('3. Create OAuth 2.0 credentials');
    console.log('4. Download credentials.json and save as gmail-config.json');
    console.log('5. Update the credentials in backend/config/gmail-config.json');
    console.log('\n📖 See docs/gmail-api-setup.md for detailed instructions');
    process.exit(1);
}

// Check if token exists
if (!fs.existsSync(TOKEN_PATH)) {
    console.log('🔐 Gmail authorization required...');
    console.log('Running authorization script...\n');
    
    const authProcess = spawn('node', ['gmail-auth.js'], {
        stdio: 'inherit',
        cwd: __dirname
    });
    
    authProcess.on('close', (code) => {
        if (code === 0) {
            console.log('\n✅ Authorization completed!');
            console.log('Starting Gmail polling service...\n');
            startPollingService();
        } else {
            console.error('\n❌ Authorization failed!');
            process.exit(1);
        }
    });
} else {
    console.log('✅ Gmail credentials and token found!');
    console.log('Starting Gmail polling service...\n');
    startPollingService();
}

function startPollingService() {
    console.log('📧 Starting Gmail email polling service...');
    console.log('⏰ Will check for new emails every 2 minutes');
    console.log('📱 New emails will appear as notifications in your system');
    console.log('⏹️ Press Ctrl+C to stop the service\n');
    
    const pollingProcess = spawn('node', ['gmail-poll.js'], {
        stdio: 'inherit',
        cwd: __dirname
    });
    
    pollingProcess.on('close', (code) => {
        console.log('\n🛑 Gmail polling service stopped.');
        process.exit(code);
    });
    
    // Handle graceful shutdown
    process.on('SIGINT', () => {
        console.log('\n🛑 Stopping Gmail service...');
        pollingProcess.kill('SIGINT');
    });
} 