import { View } from 'react-native';

import type { PdfViewProps } from '@/components/ui/PdfView';

const FRAME_STYLE = { width: '100%', height: '100%', border: 0 } as const;

export function PdfView({ uri, style }: PdfViewProps) {
  return (
    <View style={style}>
      <iframe src={uri} title="Document" style={FRAME_STYLE} />
    </View>
  );
}
