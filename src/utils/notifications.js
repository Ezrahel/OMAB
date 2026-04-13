export const sendNotification = async ({ userId, title, message, type = 'system', link = '' }) => {
    throw new Error(
        `Client-side notification inserts are disabled. Use a server endpoint or RPC-backed business event instead. ` +
        `Attempted notification for user ${userId} with title "${title}", type "${type}", link "${link}", and message "${message}".`
    );
};
