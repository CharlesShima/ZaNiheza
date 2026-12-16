import HostDuplicate from './HostDuplicate';
import HostSecurity from './HostSecurity';

// Panels at the top of a host's admin edit form: security pass + duplicate merge.
export default function HostExtras(props) {
  return (
    <>
      <HostSecurity {...props} />
      <HostDuplicate {...props} />
    </>
  );
}
