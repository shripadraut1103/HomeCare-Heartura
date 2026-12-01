import type { ReactElement } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Pdf from 'react-native-pdf';

export type PdfViewProps = {
  uri: string;
  style?: StyleProp<ViewStyle>;
  renderLoading?: () => ReactElement;
  onError?: () => void;
};

export function PdfView({ uri, style, renderLoading, onError }: PdfViewProps) {
  return (
    <Pdf
      source={{ uri, cache: false }}
      trustAllCerts={false}
      style={style}
      renderActivityIndicator={renderLoading}
      onError={onError}
    />
  );
}
