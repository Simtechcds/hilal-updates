const ID3V2_HEADER_SIZE = 10;

const decodeSyncsafeSize = (bytes) =>
  ((bytes[0] & 0x7f) << 21) | ((bytes[1] & 0x7f) << 14) | ((bytes[2] & 0x7f) << 7) | (bytes[3] & 0x7f);

/**
 * Remove ID3v2 tag blocks from the start of an MP3 buffer (may repeat).
 * @param {Buffer} buffer
 * @returns {Buffer}
 */
export const stripLeadingId3v2 = (buffer) => {
  let result = buffer;

  while (result.length >= ID3V2_HEADER_SIZE && result.subarray(0, 3).toString("ascii") === "ID3") {
    const tagSize = decodeSyncsafeSize(result.subarray(6, 10));
    const totalSize = ID3V2_HEADER_SIZE + tagSize;

    if (!Number.isFinite(tagSize) || totalSize <= 0 || totalSize > result.length) {
      break;
    }

    result = result.subarray(totalSize);
  }

  return result;
};

/**
 * Remove a trailing ID3v1 (128-byte "TAG") footer if present.
 * @param {Buffer} buffer
 * @returns {Buffer}
 */
export const stripId3v1Footer = (buffer) => {
  if (buffer.length < 128) {
    return buffer;
  }

  const footer = buffer.subarray(buffer.length - 128);
  if (footer.subarray(0, 3).toString("ascii") === "TAG") {
    return buffer.subarray(0, buffer.length - 128);
  }

  return buffer;
};

/** Strip ID3v2 headers at the start and any ID3v1 footer before re-tagging. */
export const stripAllId3Tags = (buffer) => stripId3v1Footer(stripLeadingId3v2(buffer));
