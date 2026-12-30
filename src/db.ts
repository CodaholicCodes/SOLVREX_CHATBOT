import {Pool} from 'pg';

const pool = new Pool({
    connectionString: "postgresql://postgres:krishna@localhost:5432/postgres",
});
export const query = async (text: string, params?: any[]) => pool.query(text, params);
export default pool;