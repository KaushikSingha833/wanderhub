import { describe, expect, it } from "vitest";
import {
  decryptFileBytes,
  decryptText,
  encryptFileBytes,
  encryptText,
  generateAesRoomKey,
  generateIdentityKeyPairRaw,
  unwrapAesKeyFromPeer,
  unwrapPrivateKeyWithPin,
  wrapAesKeyForPeer,
  wrapPrivateKeyWithPin,
} from "../app/lib/e2ee";

describe("AERO End-to-End Encryption (WebCrypto ECDH P-256 + AES-256-GCM)", () => {
  it("encrypts and decrypts chat text using AES-256-GCM and rejects tampering/wrong keys", async () => {
    const key1 = await generateAesRoomKey();
    const key2 = await generateAesRoomKey();
    const secret = "Hotel booking confirmation #AERO-8821 at 2:00 PM";

    const enc = await encryptText(key1, secret);
    expect(enc.ct).not.toContain("AERO-8821");

    const dec = await decryptText(key1, enc.iv, enc.ct);
    expect(dec).toBe(secret);

    await expect(decryptText(key2, enc.iv, enc.ct)).rejects.toThrow();
  });

  it("wraps and unwraps room/message keys cleanly via ECDH P-256 + HKDF", async () => {
    const alice = await generateIdentityKeyPairRaw();
    const bob = await generateIdentityKeyPairRaw();
    const eve = await generateIdentityKeyPairRaw();

    const roomKey = await generateAesRoomKey();
    const context = "aero-hotel:alice_bob";

    const wrappedForBob = await wrapAesKeyForPeer(
      alice.privateKey,
      bob.publicJwk,
      bob.keyId,
      roomKey,
      context
    );

    const unwrappedByBob = await unwrapAesKeyFromPeer(
      bob.privateKey,
      alice.publicJwk,
      wrappedForBob.wrappedKey,
      wrappedForBob.iv,
      context
    );

    const enc = await encryptText(roomKey, "Secret flight PNR: XZ992");
    expect(await decryptText(unwrappedByBob, enc.iv, enc.ct)).toBe(
      "Secret flight PNR: XZ992"
    );

    // Eve cannot unwrap Bob's wrapped key
    await expect(
      unwrapAesKeyFromPeer(
        eve.privateKey,
        alice.publicJwk,
        wrappedForBob.wrappedKey,
        wrappedForBob.iv,
        context
      )
    ).rejects.toThrow();
  });

  it("encrypts binary files and metadata before upload and restores exact bytes", async () => {
    const key = await generateAesRoomKey();
    const rawContent = new TextEncoder().encode("%PDF-1.4 fake boarding pass bytes 12345");

    const { encryptedBuffer, fileIv, encMeta } = await encryptFileBytes(
      key,
      rawContent.buffer,
      {
        fileName: "boarding_pass.pdf",
        mimeType: "application/pdf",
        bytes: rawContent.byteLength,
      }
    );

    expect(new TextDecoder().decode(new Uint8Array(encryptedBuffer))).not.toContain(
      "%PDF-1.4"
    );
    expect(encMeta.ct).not.toContain("boarding_pass");

    const restoredMeta = JSON.parse(await decryptText(key, encMeta.iv, encMeta.ct));
    expect(restoredMeta).toEqual({
      fileName: "boarding_pass.pdf",
      mimeType: "application/pdf",
      bytes: rawContent.byteLength,
    });

    const plainBytes = await decryptFileBytes(key, encryptedBuffer, fileIv);
    expect(new Uint8Array(plainBytes)).toEqual(rawContent);
  });

  it("backs up and restores private ECDH keys with a PBKDF2 PIN", async () => {
    const identity = await generateIdentityKeyPairRaw();
    const backup = await wrapPrivateKeyWithPin(
      identity.privateKey,
      identity.publicJwk,
      identity.keyId,
      "246810"
    );

    expect(backup.encryptedPrivateKey).toBeTruthy();

    await expect(unwrapPrivateKeyWithPin(backup, "000000")).rejects.toThrow();

    const restored = await unwrapPrivateKeyWithPin(backup, "246810");
    expect(restored.keyId).toBe(identity.keyId);

    const peer = await generateIdentityKeyPairRaw();
    const secretKey = await generateAesRoomKey();
    const wrapped = await wrapAesKeyForPeer(
      peer.privateKey,
      identity.publicJwk,
      identity.keyId,
      secretKey,
      "aero-trip:t1"
    );
    const unwrapped = await unwrapAesKeyFromPeer(
      restored.privateKey,
      peer.publicJwk,
      wrapped.wrappedKey,
      wrapped.iv,
      "aero-trip:t1"
    );
    const msg = await encryptText(secretKey, "Synced across devices");
    expect(await decryptText(unwrapped, msg.iv, msg.ct)).toBe("Synced across devices");
  });
});

