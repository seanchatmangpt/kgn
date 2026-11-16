
        export default async function({ message }) {
          console.log('Task executed:', message);
          return { success: true, message };
        }
      