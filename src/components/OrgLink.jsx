import { Link } from 'react-router-dom';
import { isExternal, orgPath } from '../lib/organizerSite';

// A link to an organizer page: inside the organizer site it's a normal link,
// from zaniheza.com it goes to organizer.zaniheza.com
export default function OrgLink({ to = '/', children, ...rest }) {
  const href = orgPath(to);
  return isExternal(href) ? <a href={href} {...rest}>{children}</a> : <Link to={href} {...rest}>{children}</Link>;
}
