import {
  CognitoUserPool,
  CognitoUser,
  AuthenticationDetails,
} from 'amazon-cognito-identity-js';
import { CONFIG } from './config';

const pool = new CognitoUserPool({
  UserPoolId: CONFIG.COGNITO_USER_POOL_ID,
  ClientId: CONFIG.COGNITO_CLIENT_ID,
});

export function signIn(username, password) {
  const user = new CognitoUser({ Username: username, Pool: pool });
  const authDetails = new AuthenticationDetails({ Username: username, Password: password });
  return new Promise((resolve, reject) => {
    user.authenticateUser(authDetails, {
      onSuccess: (s) => resolve(s.getIdToken().getJwtToken()),
      onFailure: (e) => reject(e),
      newPasswordRequired: () => reject(new Error('NEW_PASSWORD_REQUIRED')),
    });
  });
}

export function completeNewPassword(username, tempPassword, newPassword) {
  const user = new CognitoUser({ Username: username, Pool: pool });
  const authDetails = new AuthenticationDetails({ Username: username, Password: tempPassword });
  return new Promise((resolve, reject) => {
    user.authenticateUser(authDetails, {
      onSuccess: (s) => resolve(s.getIdToken().getJwtToken()),
      onFailure: (e) => reject(e),
      newPasswordRequired: () => {
        user.completeNewPasswordChallenge(newPassword, {}, {
          onSuccess: (s) => resolve(s.getIdToken().getJwtToken()),
          onFailure: (e) => reject(e),
        });
      },
    });
  });
}

export function getToken() {
  return new Promise((resolve) => {
    const user = pool.getCurrentUser();
    if (!user) return resolve(null);
    user.getSession((err, session) => {
      if (err || !session || !session.isValid()) return resolve(null);
      resolve(session.getIdToken().getJwtToken());
    });
  });
}

export function signOut() {
  const user = pool.getCurrentUser();
  if (user) user.signOut();
}
