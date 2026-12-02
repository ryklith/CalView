// jsdom (via react-scripts' Jest 27) lacks some Web APIs every supported
// browser has; borrow Node's implementations.
import { webcrypto } from 'crypto';
import { TextEncoder, TextDecoder } from 'util';

if (!global.crypto) global.crypto = webcrypto;
if (!global.TextEncoder) global.TextEncoder = TextEncoder;
if (!global.TextDecoder) global.TextDecoder = TextDecoder;
