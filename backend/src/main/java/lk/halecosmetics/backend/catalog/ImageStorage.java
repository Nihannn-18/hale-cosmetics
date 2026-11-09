package lk.halecosmetics.backend.catalog;

// Where product photos live. Only the address of a photo is kept in the database. Today the photos are files on disk
// (LocalImageStorage); when the site is deployed, a cloud bucket can replace it without touching anything else.
public interface ImageStorage {

	// Saves the bytes under a name the storage chooses, and returns the public address of the photo.
	String store(byte[] content, String extension);

	// Removes a photo this storage made. An address it does not recognise is ignored.
	void delete(String url);

}
