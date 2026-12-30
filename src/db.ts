import {Pool} from 'pg';
import 'dotenv/config';
const pool = new Pool({
    connectionString: `${process.env.NODE_ENV === 'production' ? process.env.DATABASE_URL : process.env.DATABASE_URL}`,
});
export const query = async (text: string, params?: any[]) => pool.query(text, params);
export default pool;