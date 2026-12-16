import { Alert } from 'react-native';
import { translate } from './language';
import { options } from './preferences';

// Native dialogs do not render the application's translated Text component.
export const showAlert: typeof Alert.alert = (title, message, buttons, config) => {
  const { lang } = options();
  Alert.alert(
    title && translate(title, lang),
    message && translate(message, lang),
    buttons?.map((button) => button.text ? { ...button, text: translate(button.text, lang) } : button),
    config,
  );
};
