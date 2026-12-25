const login = {
  "pageTitle": "লগ ইন করুন",
  "panelSubtitle": "প্রশাসন প্যানেল",
  "authError": "প্রমাণীকরণ ত্রুটি",
  "forgotPassword": "আমি আমার পাসওয়ার্ড ভুলে গেছি",
  "forgotHint": "আপনার ইমেইল লিখুন এবং আমরা আপনাকে পাসওয়ার্ড পরিবর্তনের জন্য একটি লিঙ্ক পাঠাব।",
  "backToLogin": "লগইনে ফিরে যান",
  "recoverLinkSent": "ইমেইলটি থাকলে, আমরা একটি পুনরুদ্ধার লিঙ্ক পাঠিয়েছি।",
  "recoverLinkError": "পুনরুদ্ধার লিঙ্ক পাঠানো যায়নি।",
  "languageLabel": "ভাষা",
  "hostLabelFallback": "এই প্যানেল",
  "tabs": {
    "password": "পাসওয়ার্ড",
    "passkey": "Passkey",
    "recovery": "পুনরুদ্ধার",
    "qr": "QR কোড"
  },
  "qr": {
    "alt": "সাইন ইন করার QR কোড",
    "loading": "কোড প্রস্তুত হচ্ছে…",
    "help": "LUXIPANEL অ্যাপ দিয়ে স্ক্যান করুন: মেনু › পিসিতে ঢুকতে QR স্ক্যান করুন।",
    "code": "আপনার কোড:",
    "confirm": "ফোনে নিশ্চিত করুন। নম্বরটি মিলতে হবে।",
    "approved": "সাইন ইন অনুমোদিত। খোলা হচ্ছে…",
    "expired": "কোডের মেয়াদ শেষ।",
    "rejected": "ফোন থেকে সাইন ইন প্রত্যাখ্যান করা হয়েছে।",
    "unavailable": "কোড প্রস্তুত করা যায়নি। আবার চেষ্টা করুন।",
    "refresh": "কোড রিফ্রেশ করুন"
  },
  "labels": {
    "user": "ব্যবহারকারী",
    "password": "পাসওয়ার্ড",
    "sshPassphrase": "SSH কী-এর Passphrase",
    "remember": "আমাকে মনে রাখুন",
    "email": "ইমেইল ঠিকানা",
    "recoveryCode": "পুনরুদ্ধার কোড",
    "code6Digits": "৬ অঙ্কের কোড"
  },
  "placeholders": {
    "user": "admin",
    "email": "user@domain.com",
    "password": "********",
    "sshPassphrase": "আপনার SSH কী-এর Passphrase",
    "recoveryCode": "XXXX-XXXX-XXXX",
    "totp": "000000"
  },
  "text": {
    "biometricAuth": "বায়োমেট্রিক প্রমাণীকরণ",
    "biometricHelp": "Face ID, আঙুলের ছাপ বা নিরাপত্তা কী ব্যবহার করুন",
    "usePasskey": "Passkey ব্যবহার করুন",
    "signIn": "লগ ইন করুন",
    "sendRecoveryLink": "পুনরুদ্ধার লিঙ্ক পাঠান",
    "recoveryWarning": "আপনার ডিভাইসে অ্যাক্সেস হারালে একবার ব্যবহারযোগ্য পুনরুদ্ধার কোড ব্যবহার করুন।",
    "verifyCode": "কোড যাচাই করুন",
    "twoFactorTitle": "দুই-ধাপের যাচাইকরণ",
    "twoFactorHelp": "আপনার প্রমাণীকরণ অ্যাপ থেকে কোডটি লিখুন",
    "verify": "যাচাই করুন",
    "footer": "LuxiPanel v2.0 - নিরাপদ মেইল প্রশাসন"
  },
  "errors": {
    "captchaRequired": "অনুগ্রহ করে hCaptcha চ্যালেঞ্জ সম্পূর্ণ করুন।",
    "enterEmail": "একটি ইমেইল ঠিকানা লিখুন",
    "browserNoPasskey": "আপনার ব্রাউজার Passkey সমর্থন করে না। সাম্প্রতিক Chrome, Firefox, Safari বা Edge ব্যবহার করুন।",
    "passkeyOptionsFailed": "প্রমাণীকরণ বিকল্পগুলি পাওয়া যায়নি",
    "passkeyCanceled": "প্রমাণীকরণ বাতিল করা হয়েছে",
    "passkeyCanceledByUser": "ব্যবহারকারী কর্তৃক প্রমাণীকরণ বাতিল করা হয়েছে",
    "passkeyError": "Passkey ত্রুটি",
    "enterUserRecoveryCode": "ব্যবহারকারী এবং পুনরুদ্ধার কোড লিখুন",
    "enterTotp6Digits": "কোডের ৬টি অঙ্ক লিখুন",
    "invalidTotpCode": "অবৈধ 2FA কোড"
  },
  "status": {
    "passkeyInit": "প্রমাণীকরণ শুরু হচ্ছে...",
    "passkeyWaiting": "আপনার passkey-এর জন্য অপেক্ষা করা হচ্ছে...",
    "passkeyVerifying": "যাচাই করা হচ্ছে..."
  },
  "authErrors": {
    "AUTH_ERROR": "প্রমাণীকরণ ত্রুটি।",
    "NO_SSH_KEY": "এই প্যানেলে এই ব্যবহারকারীর সাথে কোনো SSH কী যুক্ত নেই।",
    "PANEL_UNRESOLVED": "অ্যাক্সেস প্যানেল নির্ধারণ করা যায়নি।",
    "PANEL_NO_IP": "প্যানেলে কোনো IP কনফিগার করা নেই।",
    "USER_PROVISION_FAILED": "প্যানেলে ব্যবহারকারী প্রভিশন করা যায়নি।",
    "ACCOUNT_DISABLED": "অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে।",
    "ACCOUNT_NOT_FOUND": "অ্যাকাউন্ট পাওয়া যায়নি বা নিষ্ক্রিয় করা হয়েছে।",
    "USER_NOT_FOUND": "ব্যবহারকারী পাওয়া যায়নি।",
    "TWO_FA_REQUIRED": "এই অ্যাকাউন্টের জন্য 2FA প্রয়োজন। লগ ইন করার আগে সেটিংস › নিরাপত্তা থেকে এটি কনফিগার করুন।",
    "INVALID_PASSPHRASE": "ভুল passphrase।",
    "PASSPHRASE_REQUIRED": "আপনাকে ব্যবহারকারীর passphrase লিখতে হবে।",
    "PASSPHRASE_VERIFY_FAILED": "সার্ভারের বিপরীতে পাসওয়ার্ড যাচাই করা যায়নি।",
    "SERVER_SSH_KEY_MISSING": "সার্ভারের SSH কী কনফিগার করা নেই।",
    "PANEL_SSH_KEY_REJECTED": "প্যানেলের SSH কী সার্ভার দ্বারা গৃহীত হয়নি।",
    "SSH_CONNECT_FAILED": "SSH সার্ভারে সংযোগ করা যায়নি।",
    "SSH_CONNECTION_CLOSED": "SSH সংযোগ অপ্রত্যাশিতভাবে বন্ধ হয়ে গেছে।",
    "PASSWORD_LOGIN_DISABLED": "পাসওয়ার্ড দিয়ে লগইন নিষ্ক্রিয় করা হয়েছে।",
    "PASSKEY_LOGIN_DISABLED": "passkey দিয়ে লগইন নিষ্ক্রিয় করা হয়েছে।",
    "RECOVERY_LOGIN_DISABLED": "পুনরুদ্ধার কোড দিয়ে লগইন নিষ্ক্রিয় করা হয়েছে।",
    "PASSKEY_INVALID": "অবৈধ passkey।",
    "INVALID_AUTH_RESPONSE": "অবৈধ প্রমাণীকরণ প্রতিক্রিয়া।",
    "INVALID_TOTP": "অবৈধ TOTP কোড।",
    "CAPTCHA_REQUIRED": "captcha যাচাইকরণ প্রয়োজন।",
    "CAPTCHA_FAILED": "captcha যাচাইকরণ ব্যর্থ হয়েছে।"
  }
} as const;

export default login;
