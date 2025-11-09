// ProfileDataDebugger.jsx
// Simple utility for debugging profile data in the console

// Helper function that can be called from any component
export function debugProfileData(data, userData, userDetails) {
  console.log('===============================');
  console.log('PROFILE DATA DEBUGGER');
  console.log('===============================');
  
  // Log all possible sources of user name information
  console.log('DATA FROM API ENDPOINT:');
  console.log('data?.first_name:', data?.first_name);
  console.log('data?.last_name:', data?.last_name);
  console.log('data?.profile?.first_name:', data?.profile?.first_name);
  console.log('data?.profile?.last_name:', data?.profile?.last_name);
  
  console.log('\nDATA FROM CONTEXT:');
  console.log('userData?.name:', userData?.name);
  console.log('userData?.username:', userData?.username);
  console.log('userDetails?.displayName:', userDetails?.displayName);
  
  console.log('\nDATA FLOW:');
  console.log('Dashboard fetches from API -> passes to SimpleSeller as "data" prop');
  console.log('AuthContext provides userData, userRole -> used in SimpleSeller');
  console.log('UserContext provides userDetails -> used in SimpleSeller');
  
  console.log('===============================');
}

export default {
  debugProfileData
};