export const X_URLS = {
  login: 'https://x.com/i/flow/login',
  home: 'https://x.com/home',
  dmInbox: 'https://x.com/i/chat',
  explore: 'https://x.com/explore',
  compose: 'https://x.com/compose/post',
  notifications: 'https://x.com/notifications',
  search: 'https://x.com/search?q=',
  hashtag: 'https://x.com/search?q=%23',
  accountSettings: 'https://x.com/settings/account',
  emailSettings: 'https://x.com/settings/email',
  passwordSettings: 'https://x.com/settings/password',
  sessions: 'https://x.com/settings/sessions',
  language: 'https://x.com/settings/language',
  username: 'https://x.com/settings/screen_name',
  data: 'https://x.com/settings/your_twitter_data/account',
  communityBase: 'https://x.com/i/communities/',
  communitySearch: 'https://x.com/i/communities/suggested?q=',
  profileIntent: 'https://twitter.com/intent/user?user_id='
} as const;

export const X_ENDPOINTS = {
  favoriteTweet: 'https://x.com/i/api/graphql/lI07N6Otwv1PhnEgXILM7A/FavoriteTweet',
  unfavoriteTweet: 'https://x.com/i/api/graphql/ZYKSe-w7KEslx3JhSIk5LA/UnfavoriteTweet',
  createTweet: 'https://x.com/i/api/graphql/eX0PqfsNKJZ1jAgyP_rHjQ/CreateTweet',
  createRetweet: 'https://x.com/i/api/graphql/ojPdsZsimiJrUGLR1sjUtA/CreateRetweet',
  createBookmark: 'https://x.com/i/api/graphql/aoDbu3RHznuiSkQ9aNM67Q/CreateBookmark',
  followers: 'https://x.com/i/api/graphql/ou5ZQREVTM8o1MuKk9sgpA/Followers',
  following: 'https://x.com/i/api/graphql/0M9sL3Q5hSETGegnSgZzkw/Following',
  retweeters: 'https://x.com/i/api/graphql/IQ43ps3iEcdrGV_OL1QaRw/Retweeters',
  searchTimeline: 'https://x.com/i/api/graphql/bshMIjqDk8LTXTq4w91WKw/SearchTimeline',
  homeTimeline: 'https://x.com/i/api/graphql/J3P2NDyeZYgvttBXHWh_WQ/HomeTimeline',
  communitiesTimeline: 'https://x.com/i/api/graphql/CtB3bu37M7nYOng5B1PG1w/CommunitiesRankedTimeline',
  membersSlice: 'https://x.com/i/api/graphql/ZGHDj5ydTQBg9UgD9FXvhQ/membersSliceTimeline_Query',
  carouselQuery: 'https://x.com/i/api/graphql/7gBMELiDhLZ_MtyTElxYsA/CarouselQuery',
  follow: 'https://x.com/i/api/1.1/friendships/create.json'
} as const;

export const SELECTORS = {
  dmFromProfile: '[data-testid="sendDMFromProfile"]',
  dmComposerTextInput: '[data-testid="dmComposerTextInput"]',
  dmComposerTextArea: 'textarea[data-testid="dm-composer-textarea"]',
  dmComposerSend: '[data-testid="dm-composer-send-button"]',
  tweetTextareaLabel: '[data-testid="tweetTextarea_0_label"]',
  tweetTextarea: '[data-testid*="tweetTextarea_0"][role="textbox"]',
  dialogTweetTextarea: '[role="dialog"] [data-testid="tweetTextarea_0"]',
  dialogTweetButton: '[role="dialog"] [data-testid="tweetButton"]',
  followButton: '[data-testid="UserCell"] [data-testid*="-follow"]',
  replyIcon: '[data-icon="icon-reply-plus-stroke"]',
  controlViewRoleButton: '[data-testid="controlView"] [role="button"]',
  controlViewButton: '[data-testid="controlView"] button',
  viewFooterRoleButton: '[data-testid="viewFooter"] [role="button"]',
  viewFooterSpanButton: '[data-testid="viewFooter"] span[role="button"]',
  confirmationSheet: '[data-testid="confirmationSheetConfirm"]',
  alertDialogConfirm: '[role="alertdialog"] [data-testid="confirmationSheetConfirm"]',
  sheetDialogButton: '[data-testid="sheetDialog"] button:not([aria-label])',
  confirmDialogButton: 'div[role="dialog"][aria-describedby="confirmDialogDescription"] button',
  loginTextInput: '[data-testid="ocfEnterTextTextInput"][inputmode="text"]',
  loginNumericInput: '[data-testid="ocfEnterTextTextInput"][inputmode="numeric"]',
  loginCodeInput: 'div[data-testid="codeInputWrapper"] input[id="codeEntry-0"]',
  passwordAlert: '[data-testid="passwordEntry"] [role="alert"]',
  forgotPasswordLink: '[data-testid="passwordEntryForm"] div button[type="button"][class*="fui-Link"]',
  profileSaveButton: '[data-testid="Profile_Save_Button"]',
  settingsDetailSave: '[data-testid="settingsDetailSave"]',
  birthYear: '[data-testid="ProfileBirthdate_Year_Selector"]',
  birthMonth: '[data-testid="ProfileBirthdate_Month_Selector"]',
  birthDay: '[data-testid="ProfileBirthdate_Day_Selector"]',
  birthYearVisibility: '[data-testid="ProfileBirthdate_Year_Visibility"]',
  birthDayMonthVisibility: '[data-testid="ProfileBirthdate_Day_Month_Visibility"]',
  smsBlockDescription: '[data-testid="SmsBlockDescription"]',
  pinOnboardingSetupNow: '[data-testid="pin-onboarding-setup-now"]',
  scrollSnapPresentation: '[data-testid="ScrollSnap-List"] [role="presentation"]'
} as const;

export const XPATHS = {
  pinCodeInput: '//*[@data-testid="pin-code-input-container"] //input',
  sheetDialogButton: '//*[@data-testid="sheetDialog"]//button',
  authenticateText: '//*[contains(text(), "uthenticate")]'
} as const;

export const PROFILE_LINK_QUERY = '[data-testid="AppTabBar_Profile_Link"]';
